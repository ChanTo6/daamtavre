using daasrule.api.Data;
using daasrule.api.DTOs.Collaboration;
using daasrule.api.Extensions;
using daasrule.api.Filters;
using daasrule.api.Models;
using daasrule.api.Models.Enums;
using daasrule.api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace daasrule.api.Controllers;

[ApiController]
[Authorize]
[Route("api/collaboration-requests")]
public class CollaborationController : ControllerBase
{
    private readonly ApplicationDbContext _context;
    private readonly IProjectAccessService _access;
    private readonly ILogger<CollaborationController> _logger;

    public CollaborationController(
        ApplicationDbContext context,
        IProjectAccessService access,
        ILogger<CollaborationController> logger)
    {
        _context = context;
        _access = access;
        _logger = logger;
    }

    private string CurrentUserId => User.GetUserId();

    [HttpGet("pending-summary")]
    public async Task<ActionResult<List<PendingCollaborationSummaryDto>>> GetPendingSummary()
    {
        var userId = CurrentUserId;

        var result = await _context.CollaborationRequests
            .Where(r => r.Status == CollaborationStatus.Pending && r.Project!.OwnerId == userId)
            .GroupBy(r => new { r.ProjectId, ProjectTitle = r.Project!.Title })
            .Select(g => new PendingCollaborationSummaryDto
            {
                ProjectId = g.Key.ProjectId,
                ProjectTitle = g.Key.ProjectTitle,
                PendingCount = g.Count()
            })
            .ToListAsync();

        return Ok(result);
    }

    [HttpGet("~/api/projects/{projectId:int}/collaboration-requests")]
    public async Task<ActionResult<List<CollaborationRequestDto>>> GetRequestsForProject(int projectId)
    {
        var project = await _context.MusicProjects.FirstOrDefaultAsync(p => p.Id == projectId);
        if (project is null)
        {
            return NotFound();
        }

        if (!_access.IsOwner(project, CurrentUserId))
        {
            return Forbid();
        }

        var requests = await _context.CollaborationRequests
            .Include(r => r.Requester)
            .Where(r => r.ProjectId == projectId)
            .OrderByDescending(r => r.CreatedAt)
            .ToListAsync();

        return Ok(requests.Select(CollaborationRequestMapper.ToDto));
    }

    [HttpPost("~/api/projects/{projectId:int}/collaboration-requests")]
    [RequireConfirmedEmail]
    public async Task<ActionResult<CollaborationRequestDto>> CreateRequest(int projectId, CreateCollaborationRequestRequest request)
    {
        var project = await _context.MusicProjects.FirstOrDefaultAsync(p => p.Id == projectId);

        // Was missing: without the visibility check anyone could walk the id range asking to
        // collaborate on unpublished drafts, and tell from the response whether each id
        // existed and who owned it.
        if (project is null || !await _access.CanViewAsync(project, CurrentUserId))
        {
            return NotFound();
        }

        if (project.OwnerId == CurrentUserId)
        {
            return BadRequest("You cannot request to collaborate on your own project.");
        }

        // Blocking has to stop the interaction, not just hide the comments - otherwise the
        // person you blocked can still put a request in front of you.
        var blockedByOwner = await _context.UserBlocks
            .AnyAsync(b => b.BlockerId == project.OwnerId && b.BlockedId == CurrentUserId);

        if (blockedByOwner)
        {
            // Deliberately the same answer the owner's own project would give a stranger:
            // confirming the block would just tell them to try from another account.
            return NotFound();
        }

        var alreadyRequested = await _context.CollaborationRequests
            .AnyAsync(r => r.ProjectId == projectId
                           && r.RequesterId == CurrentUserId
                           && r.Status == CollaborationStatus.Pending);

        if (alreadyRequested)
        {
            return BadRequest("You already have a pending request for this project.");
        }

        var collaborationRequest = new CollaborationRequest
        {
            ProjectId = projectId,
            RequesterId = CurrentUserId,
            Message = request.Message
        };

        _context.CollaborationRequests.Add(collaborationRequest);
        try
        {
            await _context.SaveChangesAsync();
        }
        catch (DbUpdateException ex) when (ex.IsUniqueViolation())
        {
            // A concurrent request got there first.
            return BadRequest("You already have a pending request for this project.");
        }

        _logger.LogInformation(
            "Collaboration request {RequestId} created on project {ProjectId} by {UserId}",
            collaborationRequest.Id, projectId, CurrentUserId);

        await _context.Entry(collaborationRequest).Reference(r => r.Requester).LoadAsync();

        return CreatedAtAction(nameof(GetRequestsForProject), new { projectId }, CollaborationRequestMapper.ToDto(collaborationRequest));
    }

    [HttpPut("{id:int}/accept")]
    public async Task<IActionResult> AcceptRequest(int id) => await RespondToRequest(id, CollaborationStatus.Accepted);

    [HttpPut("{id:int}/reject")]
    public async Task<IActionResult> RejectRequest(int id) => await RespondToRequest(id, CollaborationStatus.Rejected);

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> WithdrawRequest(int id)
    {
        var collaborationRequest = await _context.CollaborationRequests
            .Include(r => r.Project)
            .FirstOrDefaultAsync(r => r.Id == id);

        if (collaborationRequest is null)
        {
            return NotFound();
        }

        if (collaborationRequest.RequesterId != CurrentUserId)
        {
            return Forbid();
        }

        if (collaborationRequest.Status != CollaborationStatus.Pending)
        {
            return BadRequest("Only a pending request can be withdrawn.");
        }

        _context.CollaborationRequests.Remove(collaborationRequest);
        await _context.SaveChangesAsync();

        _logger.LogInformation("Collaboration request {RequestId} withdrawn by {UserId}", id, CurrentUserId);
        return NoContent();
    }

    private async Task<IActionResult> RespondToRequest(int id, CollaborationStatus newStatus)
    {
        var collaborationRequest = await _context.CollaborationRequests
            .Include(r => r.Project)
            .FirstOrDefaultAsync(r => r.Id == id);

        if (collaborationRequest is null)
        {
            return NotFound();
        }

        if (!_access.IsOwner(collaborationRequest.Project!, CurrentUserId))
        {
            return Forbid();
        }

        if (collaborationRequest.Status != CollaborationStatus.Pending)
        {
            return BadRequest("This request has already been responded to.");
        }

        collaborationRequest.Status = newStatus;
        collaborationRequest.RespondedAt = DateTime.UtcNow;
        await _context.SaveChangesAsync();

        // Accepting grants upload rights on the project, so this is an access-control change.
        _logger.LogInformation(
            "Collaboration request {RequestId} on project {ProjectId} set to {Status} by owner {UserId} (requester {RequesterId})",
            id, collaborationRequest.ProjectId, newStatus, CurrentUserId, collaborationRequest.RequesterId);
        return NoContent();
    }
}
