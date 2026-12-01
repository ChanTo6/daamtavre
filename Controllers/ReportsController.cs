using daamtavre.api.Data;
using daamtavre.api.DTOs.Moderation;
using daamtavre.api.Extensions;
using daamtavre.api.Models;
using daamtavre.api.Models.Enums;
using daamtavre.api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace daamtavre.api.Controllers;

/// <summary>Reporting and blocking - the two user-facing halves of Google Play's and the
/// App Store's user-generated-content requirements. The operator half is AdminController.</summary>
[ApiController]
[Route("api")]
[Authorize]
public class ReportsController : ControllerBase
{
    private readonly ApplicationDbContext _context;
    private readonly IProjectAccessService _access;
    private readonly ILogger<ReportsController> _logger;

    public ReportsController(
        ApplicationDbContext context,
        IProjectAccessService access,
        ILogger<ReportsController> logger)
    {
        _context = context;
        _access = access;
        _logger = logger;
    }

    private string CurrentUserId => User.GetUserId();

    [HttpPost("reports")]
    public async Task<IActionResult> Report(CreateReportRequest request)
    {
        var targetOwnerId = await ResolveTargetOwnerAsync(request.TargetType, request.TargetId);
        if (targetOwnerId is null)
        {
            return NotFound("That content no longer exists.");
        }

        if (targetOwnerId == CurrentUserId)
        {
            return BadRequest("You can't report your own content.");
        }

        // One open report per person per item. Without this, a single user could bury the
        // moderation queue under duplicates of the same complaint.
        var alreadyReported = await _context.ContentReports.AnyAsync(r =>
            r.ReporterId == CurrentUserId
            && r.TargetType == request.TargetType
            && r.TargetId == request.TargetId
            && r.Status == ReportStatus.Pending);

        if (alreadyReported)
        {
            return BadRequest("You've already reported this. We're looking at it.");
        }

        _context.ContentReports.Add(new ContentReport
        {
            TargetType = request.TargetType,
            TargetId = request.TargetId,
            ReporterId = CurrentUserId,
            Reason = request.Reason,
            Details = request.Details,
        });

        try
        {
            await _context.SaveChangesAsync();
        }
        catch (DbUpdateException ex) when (ex.IsUniqueViolation())
        {
            return BadRequest("You've already reported this. We're looking at it.");
        }

        _logger.LogWarning(
            "Content reported: {TargetType} {TargetId} by {UserId} for {Reason}",
            request.TargetType, request.TargetId, CurrentUserId, request.Reason);

        return Accepted();
    }

    [HttpGet("blocks")]
    public async Task<ActionResult<List<BlockedUserDto>>> GetBlocks()
    {
        var blocks = await _context.UserBlocks
            .Include(b => b.Blocked)
            .Where(b => b.BlockerId == CurrentUserId)
            .OrderByDescending(b => b.CreatedAt)
            .Select(b => new BlockedUserDto
            {
                UserId = b.BlockedId,
                DisplayName = b.Blocked!.DisplayName,
                BlockedAt = b.CreatedAt,
            })
            .ToListAsync();

        return Ok(blocks);
    }

    [HttpPost("blocks/{userId}")]
    public async Task<IActionResult> Block(string userId)
    {
        if (userId == CurrentUserId)
        {
            return BadRequest("You can't block yourself.");
        }

        var exists = await _context.Users.AnyAsync(u => u.Id == userId);
        if (!exists)
        {
            return NotFound();
        }

        var alreadyBlocked = await _context.UserBlocks
            .AnyAsync(b => b.BlockerId == CurrentUserId && b.BlockedId == userId);

        if (!alreadyBlocked)
        {
            _context.UserBlocks.Add(new UserBlock { BlockerId = CurrentUserId, BlockedId = userId });
            try
            {
                await _context.SaveChangesAsync();
                _logger.LogInformation("User {UserId} blocked {BlockedUserId}", CurrentUserId, userId);
            }
            catch (DbUpdateException ex) when (ex.IsUniqueViolation())
            {
                // A concurrent request already created the block, which is the outcome asked for.
            }
        }

        return NoContent();
    }

    [HttpDelete("blocks/{userId}")]
    public async Task<IActionResult> Unblock(string userId)
    {
        var block = await _context.UserBlocks
            .FirstOrDefaultAsync(b => b.BlockerId == CurrentUserId && b.BlockedId == userId);

        if (block is null)
        {
            return NotFound();
        }

        _context.UserBlocks.Remove(block);
        await _context.SaveChangesAsync();
        _logger.LogInformation("User {UserId} unblocked {BlockedUserId}", CurrentUserId, userId);
        return NoContent();
    }

    /// <summary>Owner of the reported item, or null if it's gone or the caller can't see it.
    /// Doubles as the existence check and the "don't report yourself" check. Checking visibility
    /// stops the endpoint confirming that an unpublished project or its comments exist.</summary>
    private async Task<string?> ResolveTargetOwnerAsync(ReportTargetType targetType, int targetId)
    {
        switch (targetType)
        {
            case ReportTargetType.Project:
                var project = await _context.MusicProjects.FirstOrDefaultAsync(p => p.Id == targetId);
                return project is not null && await _access.CanViewAsync(project, CurrentUserId)
                    ? project.OwnerId
                    : null;

            case ReportTargetType.Comment:
                var comment = await _context.ProjectComments
                    .Include(c => c.Project)
                    .FirstOrDefaultAsync(c => c.Id == targetId);
                return comment?.Project is not null && await _access.CanViewAsync(comment.Project, CurrentUserId)
                    ? comment.AuthorId
                    : null;

            default:
                return null;
        }
    }
}
