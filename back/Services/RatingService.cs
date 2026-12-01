using daamtavre.api.Data;
using daamtavre.api.Models;
using Microsoft.EntityFrameworkCore;

namespace daamtavre.api.Services;

public class RatingService : IRatingService
{
    private readonly ApplicationDbContext _context;

    public RatingService(ApplicationDbContext context)
    {
        _context = context;
    }

    public async Task RecalculateRatingAsync(MusicProject project)
    {
        var stats = await _context.ProjectRatings
            .Where(r => r.ProjectId == project.Id)
            .GroupBy(r => 1)
            .Select(g => new { Count = g.Count(), Average = g.Average(r => (double)r.Score) })
            .FirstOrDefaultAsync();

        project.RatingsCount = stats?.Count ?? 0;
        project.AverageRating = stats?.Average ?? 0;

        await _context.SaveChangesAsync();
    }
}
