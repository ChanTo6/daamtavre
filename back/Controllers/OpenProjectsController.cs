using daamtavre.api.Data;
using daamtavre.api.DTOs.Common;
using daamtavre.api.DTOs.Projects;
using daamtavre.api.Models.Enums;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace daamtavre.api.Controllers;

[ApiController]
[Route("api/open-projects")]
[AllowAnonymous]
public class OpenProjectsController : ControllerBase
{
    private readonly ApplicationDbContext _context;

    public OpenProjectsController(ApplicationDbContext context)
    {
        _context = context;
    }

    [HttpGet]
    public async Task<ActionResult<PagedResult<MusicProjectSummaryDto>>> GetOpenProjects(
        [FromQuery] ProjectType? projectType,
        [FromQuery] string? genre,
        [FromQuery] string? search,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 12)
    {
        var query = _context.MusicProjects
            .Include(p => p.Owner)
            .Include(p => p.ParentProject)
            .Where(p => p.IsOpenForRemix && p.IsPublished);

        if (projectType.HasValue)
        {
            query = query.Where(p => p.ProjectType == projectType.Value);
        }

        if (!string.IsNullOrWhiteSpace(genre))
        {
            query = query.Where(p => p.Genre == genre);
        }

        if (!string.IsNullOrWhiteSpace(search))
        {
            var s = search.ToLower();
            query = query.Where(p =>
                p.Title.ToLower().Contains(s) ||
                (p.Genre != null && p.Genre.ToLower().Contains(s)) ||
                (p.Description != null && p.Description.ToLower().Contains(s)) ||
                p.Owner!.DisplayName.ToLower().Contains(s));
        }

        var paged = await query
            .OrderByDescending(p => p.CreatedAt)
            .ToPagedResultAsync(page, pageSize);

        return Ok(PagedResult<MusicProjectSummaryDto>.Create(
            paged.Items.Select(ProjectMapper.ToSummaryDto).ToList(),
            paged.TotalCount, paged.Page, paged.PageSize));
    }
}
