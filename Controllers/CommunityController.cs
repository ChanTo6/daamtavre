using daamtavre.api.Data;
using daamtavre.api.DTOs.Projects;
using daamtavre.api.Models.Enums;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace daamtavre.api.Controllers;

[ApiController]
[Route("api/community")]
[AllowAnonymous]
public class CommunityController : ControllerBase
{
    private const int TrendingWindowDays = 14;
    private const int MaxResults = 50;

    private readonly ApplicationDbContext _context;

    public CommunityController(ApplicationDbContext context)
    {
        _context = context;
    }

    [HttpGet("trending")]
    public async Task<ActionResult<List<MusicProjectSummaryDto>>> GetTrending(
        [FromQuery] ProjectType? projectType,
        [FromQuery] string? genre)
    {
        var since = DateTime.UtcNow.AddDays(-TrendingWindowDays);

        var query = _context.MusicProjects
            .Include(p => p.Owner)
            .Include(p => p.ParentProject)
            .Where(p => p.IsPublished);

        if (projectType.HasValue)
        {
            query = query.Where(p => p.ProjectType == projectType.Value);
        }

        if (!string.IsNullOrWhiteSpace(genre))
        {
            query = query.Where(p => p.Genre == genre);
        }

        var projects = await query.ToListAsync();

        var recentRatings = await _context.ProjectRatings
            .Where(r => r.CreatedAt >= since)
            .GroupBy(r => r.ProjectId)
            .Select(g => new { ProjectId = g.Key, Count = g.Count() })
            .ToDictionaryAsync(g => g.ProjectId, g => g.Count);

        var recentComments = await _context.ProjectComments
            .Where(c => c.CreatedAt >= since)
            .GroupBy(c => c.ProjectId)
            .Select(g => new { ProjectId = g.Key, Count = g.Count() })
            .ToDictionaryAsync(g => g.ProjectId, g => g.Count);

        var recentForks = await _context.MusicProjects
            .Where(p => p.ParentProjectId != null && p.CreatedAt >= since)
            .GroupBy(p => p.ParentProjectId!.Value)
            .Select(g => new { ProjectId = g.Key, Count = g.Count() })
            .ToDictionaryAsync(g => g.ProjectId, g => g.Count);

        var ranked = projects
            .Select(p => new
            {
                Project = p,
                Score = recentRatings.GetValueOrDefault(p.Id) * 2
                    + recentComments.GetValueOrDefault(p.Id)
                    + recentForks.GetValueOrDefault(p.Id) * 3
            })
            .Where(x => x.Score > 0)
            .OrderByDescending(x => x.Score)
            .ThenByDescending(x => x.Project.UpdatedAt)
            .Take(MaxResults)
            .Select(x => ProjectMapper.ToSummaryDto(x.Project));

        return Ok(ranked);
    }

    [HttpGet("top-rated")]
    public async Task<ActionResult<List<MusicProjectSummaryDto>>> GetTopRated(
        [FromQuery] ProjectType? projectType,
        [FromQuery] string? genre)
    {
        var query = _context.MusicProjects
            .Include(p => p.Owner)
            .Include(p => p.ParentProject)
            .Where(p => p.IsPublished && p.RatingsCount > 0);

        if (projectType.HasValue)
        {
            query = query.Where(p => p.ProjectType == projectType.Value);
        }

        if (!string.IsNullOrWhiteSpace(genre))
        {
            query = query.Where(p => p.Genre == genre);
        }

        var projects = await query
            .OrderByDescending(p => p.AverageRating)
            .ThenByDescending(p => p.RatingsCount)
            .Take(MaxResults)
            .ToListAsync();

        return Ok(projects.Select(ProjectMapper.ToSummaryDto));
    }
}
