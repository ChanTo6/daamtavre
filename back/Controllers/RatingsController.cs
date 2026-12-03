using daasrule.api.Data;
using daasrule.api.DTOs.Ratings;
using daasrule.api.Extensions;
using daasrule.api.Filters;
using daasrule.api.Models;
using daasrule.api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace daasrule.api.Controllers;

[ApiController]
[Route("api/projects/{projectId:int}/rating")]
public class RatingsController : ControllerBase
{
    private readonly ApplicationDbContext _context;
    private readonly IProjectAccessService _access;
    private readonly IRatingService _ratingService;

    public RatingsController(ApplicationDbContext context, IProjectAccessService access, IRatingService ratingService)
    {
        _context = context;
        _access = access;
        _ratingService = ratingService;
    }

    private string CurrentUserId => User.GetUserId();
    private string? CurrentUserIdOrNull => User.GetUserIdOrNull();

    [HttpGet]
    [AllowAnonymous]
    public async Task<ActionResult<ProjectRatingSummaryDto>> GetRating(int projectId)
    {
        var project = await _context.MusicProjects.FirstOrDefaultAsync(p => p.Id == projectId);
        if (project is null || !await _access.CanViewAsync(project, CurrentUserIdOrNull))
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
    [RequireConfirmedEmail]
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
        await _ratingService.RecalculateRatingAsync(project);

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
        await _ratingService.RecalculateRatingAsync(project);

        return NoContent();
    }
}
