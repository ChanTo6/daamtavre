using daamtavre.api.Data;
using daamtavre.api.DTOs.Profiles;
using daamtavre.api.DTOs.Projects;
using daamtavre.api.Extensions;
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
    private readonly ILogger<ProfilesController> _logger;

    public ProfilesController(ApplicationDbContext context, ILogger<ProfilesController> logger)
    {
        _context = context;
        _logger = logger;
    }

    private string CurrentUserId => User.GetUserId();
    private string? CurrentUserIdOrNull => User.GetUserIdOrNull();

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

        // The new values are left out on purpose: the log only needs to show that it changed.
        _logger.LogInformation("Profile updated by {UserId}", user.Id);

        return NoContent();
    }

    // Profile project/collaboration lists are a preview, not a full browse experience - a
    // prolific user's full history isn't needed here and was previously loaded into memory
    // in its entirety just to compute counts. Stats are now aggregate SQL queries and the
    // displayed lists are capped instead of unbounded.
    private const int ProfileListLimit = 50;

    private async Task<ActionResult<ProfileDto>> BuildProfileAsync(string userId)
    {
        var user = await _context.Users.FirstOrDefaultAsync(u => u.Id == userId);
        if (user is null)
        {
            return NotFound();
        }

        var isSelf = CurrentUserIdOrNull == userId;

        var ownedQuery = _context.MusicProjects.Where(p => p.OwnerId == userId);
        var visibleOwnedQuery = isSelf ? ownedQuery : ownedQuery.Where(p => p.IsPublished);

        var visibleOwned = await visibleOwnedQuery
            .Include(p => p.Owner)
            .Include(p => p.ParentProject)
            .OrderByDescending(p => p.CreatedAt)
            .ThenByDescending(p => p.Id)
            .Take(ProfileListLimit)
            .ToListAsync();

        var collaboratingProjectIdsQuery = _context.CollaborationRequests
            .Where(r => r.RequesterId == userId && r.Status == CollaborationStatus.Accepted)
            .Select(r => r.ProjectId)
            .Distinct();

        var collaborationsQuery = _context.MusicProjects.Where(p => collaboratingProjectIdsQuery.Contains(p.Id));
        var visibleCollaborationsQuery = isSelf ? collaborationsQuery : collaborationsQuery.Where(p => p.IsPublished);

        var visibleCollaborations = await visibleCollaborationsQuery
            .Include(p => p.Owner)
            .Include(p => p.ParentProject)
            .OrderByDescending(p => p.CreatedAt)
            .ThenByDescending(p => p.Id)
            .Take(ProfileListLimit)
            .ToListAsync();

        var projectsOwnedCount = await ownedQuery.CountAsync();
        var projectsPublishedCount = await ownedQuery.CountAsync(p => p.IsPublished);
        var collaborationsCount = await collaboratingProjectIdsQuery.CountAsync();
        var forksReceived = await _context.MusicProjects.CountAsync(p => p.OriginalAuthorId == userId);

        var ratedOwnedQuery = ownedQuery.Where(p => p.RatingsCount > 0);
        var totalRatings = await ratedOwnedQuery.SumAsync(p => (int?)p.RatingsCount) ?? 0;
        double? averageRatingReceived = totalRatings > 0
            ? await ratedOwnedQuery.SumAsync(p => p.AverageRating * p.RatingsCount) / totalRatings
            : null;

        return Ok(new ProfileDto
        {
            UserId = user.Id,
            DisplayName = user.DisplayName,
            Bio = user.Bio,
            MemberSince = user.CreatedAt,
            Stats = new ProfileStatsDto
            {
                ProjectsOwned = projectsOwnedCount,
                ProjectsPublished = projectsPublishedCount,
                CollaborationsCount = collaborationsCount,
                ForksReceived = forksReceived,
                AverageRatingReceived = averageRatingReceived
            },
            Projects = visibleOwned.Select(ProjectMapper.ToSummaryDto).ToList(),
            Collaborations = visibleCollaborations.Select(ProjectMapper.ToSummaryDto).ToList()
        });
    }
}
