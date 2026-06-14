using System.Security.Claims;
using daamtavre.api.Data;
using daamtavre.api.DTOs.Comments;
using daamtavre.api.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace daamtavre.api.Controllers;

[ApiController]
[Route("api/projects/{projectId:int}/comments")]
public class CommentsController : ControllerBase
{
    private readonly ApplicationDbContext _context;

    public CommentsController(ApplicationDbContext context)
    {
        _context = context;
    }

    private string CurrentUserId => User.FindFirstValue(ClaimTypes.NameIdentifier)!;

    [HttpGet]
    [AllowAnonymous]
    public async Task<ActionResult<List<CommentDto>>> GetComments(int projectId)
    {
        var projectExists = await _context.MusicProjects.AnyAsync(p => p.Id == projectId);
        if (!projectExists)
        {
            return NotFound();
        }

        var comments = await _context.ProjectComments
            .Include(c => c.Author)
            .Where(c => c.ProjectId == projectId)
            .OrderBy(c => c.CreatedAt)
            .ToListAsync();

        var dtosById = comments.ToDictionary(c => c.Id, ToDto);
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
    public async Task<ActionResult<CommentDto>> AddComment(int projectId, CreateCommentRequest request)
    {
        var projectExists = await _context.MusicProjects.AnyAsync(p => p.Id == projectId);
        if (!projectExists)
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

        return CreatedAtAction(nameof(GetComments), new { projectId }, ToDto(comment));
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

        if (comment.AuthorId != CurrentUserId)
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
        return NoContent();
    }

    private static CommentDto ToDto(ProjectComment comment) => new()
    {
        Id = comment.Id,
        ProjectId = comment.ProjectId,
        AuthorId = comment.AuthorId,
        AuthorDisplayName = comment.Author?.DisplayName ?? string.Empty,
        Content = comment.Content,
        CreatedAt = comment.CreatedAt,
        ParentCommentId = comment.ParentCommentId
    };
}
