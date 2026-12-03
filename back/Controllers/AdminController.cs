using daasrule.api.Constants;
using daasrule.api.Data;
using daasrule.api.DTOs.Common;
using daasrule.api.DTOs.Moderation;
using daasrule.api.Extensions;
using daasrule.api.Filters;
using daasrule.api.Models.Enums;
using daasrule.api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace daasrule.api.Controllers;

/// <summary>
/// The operator side of moderation. Play doesn't just require a report button - it requires
/// that reports get acted on, which needs somewhere for a human to act.
///
/// Membership of the Admin role is seeded from configuration at startup (Admin:Emails) and
/// there is deliberately no endpoint that grants it, so compromising an account can't be
/// escalated into moderator powers.
/// </summary>
[ApiController]
[Route("api/admin")]
[Authorize(Roles = AppRoles.Admin)]
[RequireTwoFactor]
public class AdminController : ControllerBase
{
    private readonly ApplicationDbContext _context;
    private readonly IFileStorageService _fileStorage;
    private readonly ILogger<AdminController> _logger;

    public AdminController(
        ApplicationDbContext context,
        IFileStorageService fileStorage,
        ILogger<AdminController> logger)
    {
        _context = context;
        _fileStorage = fileStorage;
        _logger = logger;
    }

    private string CurrentUserId => User.GetUserId();

    [HttpGet("reports")]
    public async Task<ActionResult<PagedResult<ContentReportDto>>> GetReports(
        [FromQuery] ReportStatus? status = ReportStatus.Pending,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 25)
    {
        _logger.LogInformation("Moderator {UserId} opened the report queue (status {Status}, page {Page})", CurrentUserId, status, page);

        var query = _context.ContentReports.Include(r => r.Reporter).AsQueryable();

        if (status.HasValue)
        {
            query = query.Where(r => r.Status == status.Value);
        }

        var paged = await query
            .OrderBy(r => r.Status == ReportStatus.Pending ? 0 : 1)
            .ThenBy(r => r.CreatedAt)
            .ToPagedResultAsync(page, pageSize);

        var dtos = new List<ContentReportDto>(paged.Items.Count);
        foreach (var report in paged.Items)
        {
            var (summary, exists) = await DescribeTargetAsync(report.TargetType, report.TargetId);
            dtos.Add(new ContentReportDto
            {
                Id = report.Id,
                TargetType = report.TargetType,
                TargetId = report.TargetId,
                ReporterId = report.ReporterId,
                ReporterDisplayName = report.Reporter?.DisplayName ?? string.Empty,
                Reason = report.Reason,
                Details = report.Details,
                Status = report.Status,
                CreatedAt = report.CreatedAt,
                ReviewedAt = report.ReviewedAt,
                ResolutionNote = report.ResolutionNote,
                TargetSummary = summary,
                TargetExists = exists,
            });
        }

        return Ok(PagedResult<ContentReportDto>.Create(dtos, paged.TotalCount, paged.Page, paged.PageSize));
    }

    /// <summary>Upholding a report takes the content down; dismissing it leaves it alone.
    /// Either way the report is closed and who closed it is recorded.</summary>
    [HttpPost("reports/{id:int}/resolve")]
    public async Task<IActionResult> Resolve(int id, ResolveReportRequest request)
    {
        var report = await _context.ContentReports.FirstOrDefaultAsync(r => r.Id == id);
        if (report is null)
        {
            return NotFound();
        }

        if (report.Status != ReportStatus.Pending)
        {
            return BadRequest("That report has already been reviewed.");
        }

        if (request.Uphold)
        {
            await TakeDownAsync(report.TargetType, report.TargetId);
        }

        report.Status = request.Uphold ? ReportStatus.Actioned : ReportStatus.Dismissed;
        report.ReviewedAt = DateTime.UtcNow;
        report.ReviewedById = CurrentUserId;
        report.ResolutionNote = request.Note;

        // Any other open report about the same item is now answered too.
        var siblings = await _context.ContentReports
            .Where(r => r.Id != id
                        && r.Status == ReportStatus.Pending
                        && r.TargetType == report.TargetType
                        && r.TargetId == report.TargetId)
            .ToListAsync();

        foreach (var sibling in siblings)
        {
            sibling.Status = report.Status;
            sibling.ReviewedAt = report.ReviewedAt;
            sibling.ReviewedById = CurrentUserId;
            sibling.ResolutionNote = request.Note;
        }

        await _context.SaveChangesAsync();

        _logger.LogWarning(
            "Report {ReportId} ({TargetType} {TargetId}) resolved as {Status} by {UserId}",
            id, report.TargetType, report.TargetId, report.Status, CurrentUserId);

        return NoContent();
    }

    private async Task<(string? Summary, bool Exists)> DescribeTargetAsync(
        ReportTargetType targetType,
        int targetId)
    {
        if (targetType == ReportTargetType.Project)
        {
            var project = await _context.MusicProjects
                .Where(p => p.Id == targetId)
                .Select(p => new { p.Title, p.Description, Owner = p.Owner!.DisplayName })
                .FirstOrDefaultAsync();

            return project is null
                ? (null, false)
                : ($"\"{project.Title}\" by {project.Owner}\n{project.Description}", true);
        }

        var comment = await _context.ProjectComments
            .Where(c => c.Id == targetId)
            .Select(c => new { c.Content, Author = c.Author!.DisplayName })
            .FirstOrDefaultAsync();

        return comment is null ? (null, false) : ($"{comment.Author}: {comment.Content}", true);
    }

    private async Task TakeDownAsync(ReportTargetType targetType, int targetId)
    {
        if (targetType == ReportTargetType.Comment)
        {
            var comment = await _context.ProjectComments.FirstOrDefaultAsync(c => c.Id == targetId);
            if (comment is null)
            {
                return;
            }

            // Replies point at this row with DeleteBehavior.Restrict, so a thread with
            // answers can't be deleted outright - blanking the content removes what was
            // objectionable while leaving the replies readable.
            var hasReplies = await _context.ProjectComments.AnyAsync(c => c.ParentCommentId == targetId);
            if (hasReplies)
            {
                comment.Content = "[removed by moderator]";
            }
            else
            {
                _context.ProjectComments.Remove(comment);
            }

            return;
        }

        var project = await _context.MusicProjects
            .Include(p => p.Assets)
            .FirstOrDefaultAsync(p => p.Id == targetId);

        if (project is null)
        {
            return;
        }

        // Unpublished rather than deleted: forks and collaborators depend on the row, and a
        // takedown should be reversible if it turns out to have been wrong. Marking the
        // assets rejected is what actually stops the files being served.
        project.IsPublished = false;
        project.PublishedAt = null;
        project.IsOpenForRemix = false;
        project.UpdatedAt = DateTime.UtcNow;

        foreach (var asset in project.Assets.Where(a => a.UploadStatus != AssetUploadStatus.Rejected))
        {
            asset.UploadStatus = AssetUploadStatus.Rejected;
            asset.RejectionReason = "Removed after a content report.";

            var stillReferenced = await _context.ProjectAssets
                .AnyAsync(a => a.FilePath == asset.FilePath && a.Id != asset.Id);
            if (!stillReferenced)
            {
                _fileStorage.DeleteFile(asset.FilePath);
            }
        }
    }
}
