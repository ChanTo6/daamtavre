using daamtavre.api.Data;
using daamtavre.api.Models;
using daamtavre.api.Models.Enums;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace daamtavre.api.Services;

/// <summary>
/// Deletes an account the only way this data model safely can.
///
/// A hard delete of the user row is not on the table. Five relationships point at it with
/// DeleteBehavior.Restrict (assets, comments, versions, ratings, collaboration requests), so
/// the delete would simply fail for anyone who has ever used the app. Cascading instead
/// would be worse: a project other people forked, contributed files to and commented on
/// would vanish out from under them, and their work would go with it.
///
/// So the person is erased and the collaborative record is kept, attributed to a tombstone:
///
///   - Identity data (email, username, password, display name, bio) is overwritten.
///   - The account is locked out permanently and its security stamp rotated, so it can
///     never be signed into again.
///   - Refresh tokens are revoked.
///   - Projects nobody else has a stake in - no accepted collaborators, no forks, no files
///     or comments from anyone else - are hard-deleted along with their files, because that
///     content really was only ever theirs.
///
/// This is what "delete my account" means here, and the UI says so before asking to confirm.
/// </summary>
public class AccountDeletionService : IAccountDeletionService
{
    private readonly ApplicationDbContext _context;
    private readonly UserManager<ApplicationUser> _userManager;
    private readonly IFileStorageService _fileStorage;
    private readonly ITokenRevocationService _revocations;
    private readonly ILogger<AccountDeletionService> _logger;

    public AccountDeletionService(
        ApplicationDbContext context,
        UserManager<ApplicationUser> userManager,
        IFileStorageService fileStorage,
        ITokenRevocationService revocations,
        ILogger<AccountDeletionService> logger)
    {
        _context = context;
        _userManager = userManager;
        _fileStorage = fileStorage;
        _revocations = revocations;
        _logger = logger;
    }

    public async Task<int> DeleteAccountAsync(string userId)
    {
        var user = await _context.Users.FirstOrDefaultAsync(u => u.Id == userId)
            ?? throw new InvalidOperationException($"User {userId} was not found.");

        var removedProjects = await RemoveSolelyOwnedProjectsAsync(userId);

        // Anything still referencing this user is now shared work, so the reference stays and
        // only the identity behind it is erased. The placeholder address uses .invalid, which
        // RFC 2606 reserves precisely so it can never route anywhere real.
        user.Email = $"deleted-{user.Id}@deleted.invalid";
        user.NormalizedEmail = user.Email.ToUpperInvariant();
        user.UserName = $"deleted-{user.Id}";
        user.NormalizedUserName = user.UserName.ToUpperInvariant();
        user.EmailConfirmed = false;
        user.PhoneNumber = null;
        user.PhoneNumberConfirmed = false;
        user.DisplayName = "Deleted user";
        user.Bio = null;
        user.PasswordHash = null;
        user.IsDeleted = true;
        user.DeletedAt = DateTime.UtcNow;

        // Belt and braces alongside the null password hash: even if some future sign-in path
        // doesn't check for a password, a permanent lockout stops it.
        user.LockoutEnabled = true;
        user.LockoutEnd = DateTimeOffset.MaxValue;

        await _userManager.UpdateSecurityStampAsync(user);

        // Kills the access tokens already in the wild. Without this the account would stay
        // usable for up to Jwt:ExpiryMinutes after the user asked for it to be deleted.
        _revocations.RevokeTokensIssuedBefore(userId);

        // Refresh tokens are database-backed, so they are revoked directly.
        var refreshTokens = await _context.RefreshTokens
            .Where(t => t.UserId == userId && t.RevokedAt == null)
            .ToListAsync();
        foreach (var token in refreshTokens)
        {
            token.RevokedAt = DateTime.UtcNow;
        }

        // Their blocks are personal preferences with no meaning once the account is gone.
        // Blocks *against* them are kept - the other user's choice is still theirs to make.
        var blocks = await _context.UserBlocks.Where(b => b.BlockerId == userId).ToListAsync();
        _context.UserBlocks.RemoveRange(blocks);

        await _context.SaveChangesAsync();

        _logger.LogInformation(
            "Account {UserId} deleted: anonymized, {ProjectCount} solely-owned project(s) removed.",
            userId, removedProjects);

        return removedProjects;
    }

    /// <summary>Hard-deletes the projects that were only ever this user's: no accepted
    /// collaborator, no fork depending on them, and no file or comment from anyone else.</summary>
    private async Task<int> RemoveSolelyOwnedProjectsAsync(string userId)
    {
        var owned = await _context.MusicProjects
            .Include(p => p.Assets)
            .Where(p => p.OwnerId == userId)
            .ToListAsync();

        var removedCount = 0;

        foreach (var project in owned)
        {
            var hasCollaborators = await _context.CollaborationRequests
                .AnyAsync(r => r.ProjectId == project.Id && r.Status == CollaborationStatus.Accepted);
            var hasForks = await _context.MusicProjects.AnyAsync(p => p.ParentProjectId == project.Id);
            var hasOtherAssets = project.Assets.Any(a => a.UploadedById != userId);
            var hasOtherComments = await _context.ProjectComments
                .AnyAsync(c => c.ProjectId == project.Id && c.AuthorId != userId);

            if (hasCollaborators || hasForks || hasOtherAssets || hasOtherComments)
            {
                continue;
            }

            var filePaths = project.Assets.Select(a => a.FilePath).ToList();
            _context.MusicProjects.Remove(project);
            await _context.SaveChangesAsync();

            foreach (var filePath in filePaths)
            {
                // Forking copies FilePath rather than duplicating the file, so a path can
                // still be referenced by a project that isn't being deleted here.
                var stillReferenced = await _context.ProjectAssets.AnyAsync(a => a.FilePath == filePath);
                if (!stillReferenced)
                {
                    _fileStorage.DeleteFile(filePath);
                }
            }

            removedCount++;
        }

        return removedCount;
    }
}
