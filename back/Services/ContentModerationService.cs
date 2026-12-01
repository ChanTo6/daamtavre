using daamtavre.api.Data;
using Microsoft.EntityFrameworkCore;

namespace daamtavre.api.Services;

public class ContentModerationService : IContentModerationService
{
    private readonly ApplicationDbContext _context;

    public ContentModerationService(ApplicationDbContext context)
    {
        _context = context;
    }

    public async Task<HashSet<string>> GetBlockedUserIdsAsync(string? userId)
    {
        if (string.IsNullOrEmpty(userId))
        {
            return [];
        }

        var blocked = await _context.UserBlocks
            .Where(b => b.BlockerId == userId)
            .Select(b => b.BlockedId)
            .ToListAsync();

        return blocked.ToHashSet();
    }
}
