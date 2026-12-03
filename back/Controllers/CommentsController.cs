using daasrule.api.Data;
using daasrule.api.DTOs.Comments;
using daasrule.api.Extensions;
using daasrule.api.Filters;
using daasrule.api.Models;
using daasrule.api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace daasrule.api.Controllers;

[ApiController]
[Route("api/projects/{projectId:int}/comments")]
public class CommentsController : ControllerBase
{
    private readonly ApplicationDbContext _context;
    private readonly IProjectAccessService _access;
    private readonly IContentModerationService _moderation;
    private readonly ILogger<CommentsController> _logger;

    public CommentsController(
        ApplicationDbContext context,
        IProjectAccessService access,
        IContentModerationService moderation,
        ILogger<CommentsController> logger)
    {
        _context = context;
        _access = access;
        _moderation = moderation;
        _logger = logger;
    }

    private string CurrentUserId => User.GetUserId();
    private string? CurrentUserIdOrNull => User.GetUserIdOrNull();

    [HttpGet]
    [AllowAnonymous]
    public async Task<ActionResult<List<CommentDto>>> GetComments(int projectId)
    {
        var project = await _context.MusicProjects.FirstOrDefaultAsync(p => p.Id == projectId);
        if (project is null || !await _access.CanViewAsync(project, CurrentUserIdOrNull))
        {
            return NotFound();
        }

        var comments = await _context.ProjectComments
            .Include(c => c.Author)
            .Where(c => c.ProjectId == projectId)
            .OrderBy(c => c.CreatedAt)
            .ToListAsync();

        // Blocking has to hide the blocked person's comments from the blocker, which is the
        // whole point of it. Replies to a hidden comment stay visible - they belong to
        // someone the reader hasn't blocked - so the comment is tombstoned rather than
        // dropped, which also keeps the thread structure intact.
        var blockedUserIds = await _moderation.GetBlockedUserIdsAsync(CurrentUserIdOrNull);

        var dtosById = comments.ToDictionary(c => c.Id, comment =>
        {
            var dto = CommentMapper.ToDto(comment);
            if (blockedUserIds.Contains(comment.AuthorId))
            {
                dto.Content = "[blocked]";
                dto.AuthorDisplayName = "Blocked user";
                dto.IsFromBlockedUser = true;
            }
            return dto;
        });

        var roots = new List<CommentDto>();

        foreach (var comment in comments)
        {
            var dto = dtosById[comment.Id];
            if (comment.ParentCommentId.HasValue && dtosById.TryGetValue(comment.ParentCommentId.Value, out var parentDto))
            {
                parentDto.Replies.Add(dto);
            }
            else
            {
                roots.Add(dto);
            }
        }

        return Ok(roots);
    }

    [HttpPost]
    [Authorize]
    [RequireConfirmedEmail]
    public async Task<ActionResult<CommentDto>> AddComment(int projectId, CreateCommentRequest request)
    {
        var project = await _context.MusicProjects.FirstOrDefaultAsync(p => p.Id == projectId);
        if (project is null || !await _access.CanViewAsync(project, CurrentUserId))
        {
            return NotFound();
        }

        if (request.ParentCommentId.HasValue)
        {
            var parentExists = await _context.ProjectComments
                .AnyAsync(c => c.Id == request.ParentCommentId.Value && c.ProjectId == projectId);

            if (!parentExists)
            {
                return BadRequest("Parent comment was not found in this project.");
            }
        }

        var comment = new ProjectComment
        {
            ProjectId = projectId,
            AuthorId = CurrentUserId,
            Content = request.Content,
            ParentCommentId = request.ParentCommentId
        };

        _context.ProjectComments.Add(comment);
        await _context.SaveChangesAsync();

        await _context.Entry(comment).Reference(c => c.Author).LoadAsync();

        return CreatedAtAction(nameof(GetComments), new { projectId }, CommentMapper.ToDto(comment));
    }

    [HttpDelete("{commentId:int}")]
    [Authorize]
    public async Task<IActionResult> DeleteComment(int projectId, int commentId)
    {
        var comment = await _context.ProjectComments
            .FirstOrDefaultAsync(c => c.Id == commentId && c.ProjectId == projectId);

        if (comment is null)
        {
            return NotFound();
        }

        // The author, or the owner of the project it sits on. An owner who can't remove an
        // abusive comment from their own project has to wait for a moderator, which is not a
        // reasonable answer for the person it's aimed at.
        var projectOwnerId = await _context.MusicProjects
            .Where(p => p.Id == projectId)
            .Select(p => p.OwnerId)
            .FirstOrDefaultAsync();

        if (comment.AuthorId != CurrentUserId && projectOwnerId != CurrentUserId)
        {
            return Forbid();
        }

        var hasReplies = await _context.ProjectComments.AnyAsync(c => c.ParentCommentId == commentId);
        if (hasReplies)
        {
            return BadRequest("Cannot delete a comment that has replies.");
        }

        _context.ProjectComments.Remove(comment);
        await _context.SaveChangesAsync();

        _logger.LogInformation(
            "Comment {CommentId} on project {ProjectId} by {AuthorId} deleted by {UserId}",
            commentId, projectId, comment.AuthorId, CurrentUserId);
        return NoContent();
    }
}
