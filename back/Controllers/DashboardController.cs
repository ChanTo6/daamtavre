using daamtavre.api.Data;
using daamtavre.api.DTOs.Dashboard;
using daamtavre.api.Extensions;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace daamtavre.api.Controllers;

[ApiController]
[Route("api/dashboard")]
[Authorize]
public class DashboardController : ControllerBase
{
    private readonly ApplicationDbContext _context;

    public DashboardController(ApplicationDbContext context)
    {
        _context = context;
    }

    private string CurrentUserId => User.GetUserId();

    [HttpGet("summary")]
    public async Task<ActionResult<DashboardSummaryDto>> GetSummary()
    {
        var userId = CurrentUserId;
        var totalProjects = await _context.MusicProjects.CountAsync(p => p.OwnerId == userId);
        var publishedCount = await _context.MusicProjects.CountAsync(p => p.OwnerId == userId && p.IsPublished);

        return Ok(new DashboardSummaryDto
        {
            TotalProjects = totalProjects,
            PublishedCount = publishedCount,
            DraftCount = totalProjects - publishedCount
        });
    }
}
