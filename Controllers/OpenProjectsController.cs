using daamtavre.api.Data;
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
    public async Task<ActionResult<List<MusicProjectSummaryDto>>> GetOpenProjects(
        [FromQuery] ProjectType? projectType,
        [FromQuery] string? genre)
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

        var projects = await query
            .OrderByDescending(p => p.CreatedAt)
            .ToListAsync();

        return Ok(projects.Select(ProjectMapper.ToSummaryDto));
    }
}
