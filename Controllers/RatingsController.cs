using System.Security.Claims;
using daamtavre.api.Data;
using daamtavre.api.DTOs.Ratings;
using daamtavre.api.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace daamtavre.api.Controllers;

[ApiController]
[Route("api/projects/{projectId:int}/rating")]
public class RatingsController : ControllerBase
{
    private readonly ApplicationDbContext _context;

    public RatingsController(ApplicationDbContext context)
    {
        _context = context;
    }

    private string CurrentUserId => User.FindFirstValue(ClaimTypes.NameIdentifier)!;
    private string? CurrentUserIdOrNull => User.FindFirstValue(ClaimTypes.NameIdentifier);

    [HttpGet]
    [AllowAnonymous]
    public async Task<ActionResult<ProjectRatingSummaryDto>> GetRating(int projectId)
    {
        var project = await _context.MusicProjects.FirstOrDefaultAsync(p => p.Id == projectId);
        if (project is null)
        {
            return NotFound();
        }

        int? myScore = null;
        var userId = CurrentUserIdOrNull;
        if (userId is not null)
        {
            myScore = await _context.ProjectRatings
                .Where(r => r.ProjectId == projectId && r.UserId == userId)
                .Select(r => (int?)r.Score)
                .FirstOrDefaultAsync();
        }

        return Ok(new ProjectRatingSummaryDto
        {
            AverageRating = project.AverageRating,
            RatingsCount = project.RatingsCount,
            MyScore = myScore
        });
    }

    [HttpPut]
    [Authorize]
    public async Task<ActionResult<ProjectRatingSummaryDto>> RateProject(int projectId, RateProjectRequest request)
    {
        var project = await _context.MusicProjects.FirstOrDefaultAsync(p => p.Id == projectId);
        if (project is null)
        {
            return NotFound();
        }

        if (!project.IsPublished)
        {
            return BadRequest("This project is not published yet.");
        }

        if (project.OwnerId == CurrentUserId)
        {
            return BadRequest("You cannot rate your own project.");
        }

        var rating = await _context.ProjectRatings
            .FirstOrDefaultAsync(r => r.ProjectId == projectId && r.UserId == CurrentUserId);

        if (rating is null)
        {
            rating = new ProjectRating
            {
                ProjectId = projectId,
                UserId = CurrentUserId,
                Score = request.Score
            };
            _context.ProjectRatings.Add(rating);
        }
        else
        {
            rating.Score = request.Score;
            rating.UpdatedAt = DateTime.UtcNow;
        }

        await _context.SaveChangesAsync();
        await RecalculateRatingAsync(project);

        return Ok(new ProjectRatingSummaryDto
        {
            AverageRating = project.AverageRating,
            RatingsCount = project.RatingsCount,
            MyScore = rating.Score
        });
    }

    [HttpDelete]
    [Authorize]
    public async Task<IActionResult> RemoveRating(int projectId)
    {
        var project = await _context.MusicProjects.FirstOrDefaultAsync(p => p.Id == projectId);
        if (project is null)
        {
            return NotFound();
        }

        var rating = await _context.ProjectRatings
            .FirstOrDefaultAsync(r => r.ProjectId == projectId && r.UserId == CurrentUserId);

        if (rating is null)
        {
            return NotFound();
        }

        _context.ProjectRatings.Remove(rating);
        await _context.SaveChangesAsync();
        await RecalculateRatingAsync(project);

        return NoContent();
    }

    private async Task RecalculateRatingAsync(MusicProject project)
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
