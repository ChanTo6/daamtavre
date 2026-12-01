using System.Security.Cryptography;
using System.Text;
using daamtavre.api.Configuration;
using daamtavre.api.Data;
using daamtavre.api.Models;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace daamtavre.api.Services;

public class RefreshTokenService : IRefreshTokenService
{
    private readonly ApplicationDbContext _context;
    private readonly ITokenService _tokenService;
    private readonly UserManager<ApplicationUser> _userManager;
    private readonly JwtSettings _jwtSettings;
    private readonly ILogger<RefreshTokenService> _logger;

    public RefreshTokenService(
        ApplicationDbContext context,
        ITokenService tokenService,
        UserManager<ApplicationUser> userManager,
        IOptions<JwtSettings> jwtSettings,
        ILogger<RefreshTokenService> logger)
    {
        _context = context;
        _tokenService = tokenService;
        _userManager = userManager;
        _jwtSettings = jwtSettings.Value;
        _logger = logger;
    }

    /// <summary>Hex SHA-256. The token itself is never stored, so a dump of this table can't
    /// be replayed against the API.</summary>
    private static string Hash(string token) =>
        Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(token)));

    private static string NewToken() =>
        // 32 bytes from a CSPRNG - guessing one is not a realistic attack, unlike a GUID,
        // which is not generated for unpredictability.
        Convert.ToBase64String(RandomNumberGenerator.GetBytes(32));

    public async Task<string> IssueAsync(ApplicationUser user)
    {
        var token = NewToken();

        _context.RefreshTokens.Add(new RefreshToken
        {
            UserId = user.Id,
            TokenHash = Hash(token),
            ExpiresAt = DateTime.UtcNow.AddDays(_jwtSettings.RefreshTokenDays),
        });

        await _context.SaveChangesAsync();
        return token;
    }

    public async Task<RefreshResult?> RedeemAsync(string refreshToken)
    {
        var hash = Hash(refreshToken);
        var stored = await _context.RefreshTokens
            .Include(t => t.User)
            .FirstOrDefaultAsync(t => t.TokenHash == hash);

        if (stored is null)
        {
            return null;
        }

        // A token that was already rotated coming back means the client that held it never
        // moved on - i.e. someone else has a copy. Revoke the whole chain rather than
        // handing out a session to whichever party asked second.
        if (stored.ReplacedByTokenId is not null)
        {
            _logger.LogWarning(
                "Refresh token reuse detected for user {UserId}; revoking every active token for that account.",
                stored.UserId);
            await RevokeAllForUserAsync(stored.UserId);
            return null;
        }

        if (!stored.IsActive || stored.User is null || stored.User.IsDeleted)
        {
            return null;
        }

        // The checks above read and then write, so two requests racing with the same token
        // could both pass them and both get a session. Claiming the row with a conditional
        // UPDATE lets exactly one win; the loser is treated as reuse. The in-memory test
        // provider can't run ExecuteUpdate, which is why this is limited to relational databases.
        if (_context.Database.IsRelational())
        {
            var claimed = await _context.RefreshTokens
                .Where(t => t.Id == stored.Id && t.RevokedAt == null && t.ReplacedByTokenId == null)
                .ExecuteUpdateAsync(s => s.SetProperty(t => t.RevokedAt, DateTime.UtcNow));

            if (claimed == 0)
            {
                _logger.LogWarning(
                    "Concurrent refresh token reuse detected for user {UserId}; revoking every active token for that account.",
                    stored.UserId);
                await RevokeAllForUserAsync(stored.UserId);
                return null;
            }
        }

        var replacement = new RefreshToken
        {
            UserId = stored.UserId,
            TokenHash = string.Empty, // set below, once the token exists
            ExpiresAt = DateTime.UtcNow.AddDays(_jwtSettings.RefreshTokenDays),
        };

        var newToken = NewToken();
        replacement.TokenHash = Hash(newToken);

        _context.RefreshTokens.Add(replacement);
        await _context.SaveChangesAsync();

        stored.RevokedAt = DateTime.UtcNow;
        stored.ReplacedByTokenId = replacement.Id;
        await _context.SaveChangesAsync();

        // Roles are re-read rather than carried over, so revoking someone's moderator role
        // takes effect at their next refresh instead of persisting in reissued tokens.
        var roles = await _userManager.GetRolesAsync(stored.User);

        return new RefreshResult(_tokenService.CreateToken(stored.User, roles), newToken, stored.User);
    }

    public async Task RevokeAsync(string refreshToken)
    {
        var hash = Hash(refreshToken);
        var stored = await _context.RefreshTokens.FirstOrDefaultAsync(t => t.TokenHash == hash);
        if (stored is null || stored.RevokedAt is not null)
        {
            return;
        }

        stored.RevokedAt = DateTime.UtcNow;
        await _context.SaveChangesAsync();
    }

    public async Task RevokeAllForUserAsync(string userId)
    {
        var active = await _context.RefreshTokens
            .Where(t => t.UserId == userId && t.RevokedAt == null)
            .ToListAsync();

        foreach (var token in active)
        {
            token.RevokedAt = DateTime.UtcNow;
        }

        await _context.SaveChangesAsync();
    }
}
