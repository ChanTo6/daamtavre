using daamtavre.api.Data;
using daamtavre.api.DTOs.Common;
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
    public async Task<ActionResult<PagedResult<MusicProjectSummaryDto>>> GetTrending(
        [FromQuery] ProjectType? projectType,
        [FromQuery] string? genre,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 12)
    {
        (page, pageSize) = PagingExtensions.ClampPaging(page, pageSize);

        var since = DateTime.UtcNow.AddDays(-TrendingWindowDays);

        var baseQuery = _context.MusicProjects.Where(p => p.IsPublished);

        if (projectType.HasValue)
        {
            baseQuery = baseQuery.Where(p => p.ProjectType == projectType.Value);
        }

        if (!string.IsNullOrWhiteSpace(genre))
        {
            baseQuery = baseQuery.Where(p => p.Genre == genre);
        }

        // The score is computed via correlated COUNT subqueries so SQL Server does the
        // aggregation, filtering, ranking, and paging itself - this used to load every
        // published project (plus every recent rating/comment/fork) into memory first and
        // rank in C#, which would degrade hard as the catalog grew.
        var scoredQuery = baseQuery.Select(p => new
        {
            Project = p,
            Score = _context.ProjectRatings.Count(r => r.ProjectId == p.Id && r.CreatedAt >= since) * 2
                + _context.ProjectComments.Count(c => c.ProjectId == p.Id && c.CreatedAt >= since)
                + _context.MusicProjects.Count(f => f.ParentProjectId == p.Id && f.CreatedAt >= since) * 3
        }).Where(x => x.Score > 0);

        var totalCount = Math.Min(await scoredQuery.CountAsync(), MaxResults);

        var ranked = await scoredQuery
            .OrderByDescending(x => x.Score)
            .ThenByDescending(x => x.Project.UpdatedAt)
            .ThenByDescending(x => x.Project.Id)
            .Skip((page - 1) * pageSize)
            .Take(Math.Min(pageSize, Math.Max(MaxResults - (page - 1) * pageSize, 0)))
            .Select(x => x.Project)
            .Include(p => p.Owner)
            .Include(p => p.ParentProject)
            .ToListAsync();

        return Ok(PagedResult<MusicProjectSummaryDto>.Create(
            ranked.Select(ProjectMapper.ToSummaryDto).ToList(),
            totalCount, page, pageSize));
    }

    [HttpGet("top-rated")]
    public async Task<ActionResult<PagedResult<MusicProjectSummaryDto>>> GetTopRated(
        [FromQuery] ProjectType? projectType,
        [FromQuery] string? genre,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 12)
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

        var paged = await query
            .OrderByDescending(p => p.AverageRating)
            .ThenByDescending(p => p.RatingsCount)
            .ThenByDescending(p => p.Id)
            .ToPagedResultAsync(page, pageSize);

        return Ok(PagedResult<MusicProjectSummaryDto>.Create(
            paged.Items.Select(ProjectMapper.ToSummaryDto).ToList(),
            paged.TotalCount, paged.Page, paged.PageSize));
    }
}
