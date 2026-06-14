using System.Security.Claims;
using daamtavre.api.Data;
using daamtavre.api.DTOs.Profiles;
using daamtavre.api.DTOs.Projects;
using daamtavre.api.Models.Enums;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace daamtavre.api.Controllers;

[ApiController]
[Route("api/profiles")]
public class ProfilesController : ControllerBase
{
    private readonly ApplicationDbContext _context;

    public ProfilesController(ApplicationDbContext context)
    {
        _context = context;
    }

    private string CurrentUserId => User.FindFirstValue(ClaimTypes.NameIdentifier)!;
    private string? CurrentUserIdOrNull => User.FindFirstValue(ClaimTypes.NameIdentifier);

    [HttpGet("me")]
    [Authorize]
    public Task<ActionResult<ProfileDto>> GetMyProfile() => BuildProfileAsync(CurrentUserId);

    [HttpGet("{userId}")]
    [AllowAnonymous]
    public Task<ActionResult<ProfileDto>> GetProfile(string userId) => BuildProfileAsync(userId);

    [HttpPut("me")]
    [Authorize]
    public async Task<IActionResult> UpdateProfile(UpdateProfileRequest request)
    {
        var user = await _context.Users.FirstOrDefaultAsync(u => u.Id == CurrentUserId);
        if (user is null)
        {
            return NotFound();
        }

        user.DisplayName = request.DisplayName;
        user.Bio = request.Bio;
        await _context.SaveChangesAsync();

        return NoContent();
    }

    private async Task<ActionResult<ProfileDto>> BuildProfileAsync(string userId)
    {
        var user = await _context.Users.FirstOrDefaultAsync(u => u.Id == userId);
        if (user is null)
        {
            return NotFound();
        }

        var isSelf = CurrentUserIdOrNull == userId;

        var ownedProjects = await _context.MusicProjects
            .Include(p => p.Owner)
            .Include(p => p.ParentProject)
            .Where(p => p.OwnerId == userId)
            .OrderByDescending(p => p.CreatedAt)
            .ToListAsync();

        var visibleOwned = isSelf ? ownedProjects : ownedProjects.Where(p => p.IsPublished).ToList();

        var collaboratingProjectIds = await _context.CollaborationRequests
            .Where(r => r.RequesterId == userId && r.Status == CollaborationStatus.Accepted)
            .Select(r => r.ProjectId)
            .ToListAsync();

        var collaborations = await _context.MusicProjects
            .Include(p => p.Owner)
            .Include(p => p.ParentProject)
            .Where(p => collaboratingProjectIds.Contains(p.Id))
            .OrderByDescending(p => p.CreatedAt)
            .ToListAsync();

        var visibleCollaborations = isSelf ? collaborations : collaborations.Where(p => p.IsPublished).ToList();

        var forksReceived = await _context.MusicProjects.CountAsync(p => p.OriginalAuthorId == userId);

        double? averageRatingReceived = null;
        var ratedProjects = ownedProjects.Where(p => p.RatingsCount > 0).ToList();
        if (ratedProjects.Count > 0)
        {
            var totalRatings = ratedProjects.Sum(p => p.RatingsCount);
            var weightedSum = ratedProjects.Sum(p => p.AverageRating * p.RatingsCount);
            averageRatingReceived = weightedSum / totalRatings;
        }

        return Ok(new ProfileDto
        {
            UserId = user.Id,
            DisplayName = user.DisplayName,
            Bio = user.Bio,
            MemberSince = user.CreatedAt,
            Stats = new ProfileStatsDto
            {
                ProjectsOwned = ownedProjects.Count,
                ProjectsPublished = ownedProjects.Count(p => p.IsPublished),
                CollaborationsCount = collaborations.Count,
                ForksReceived = forksReceived,
                AverageRatingReceived = averageRatingReceived
            },
            Projects = visibleOwned.Select(ProjectMapper.ToSummaryDto).ToList(),
            Collaborations = visibleCollaborations.Select(ProjectMapper.ToSummaryDto).ToList()
        });
    }
}
