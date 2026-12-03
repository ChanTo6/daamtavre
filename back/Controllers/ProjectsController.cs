using daasrule.api.Data;
using daasrule.api.DTOs.Common;
using daasrule.api.DTOs.Contributors;
using daasrule.api.DTOs.Projects;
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
[Route("api/[controller]")]
public class ProjectsController : ControllerBase
{
    private readonly ApplicationDbContext _context;
    private readonly IFileStorageService _fileStorageService;
    private readonly IProjectAccessService _access;
    private readonly IProjectContributorsService _contributors;
    private readonly ILogger<ProjectsController> _logger;

    public ProjectsController(
        ApplicationDbContext context,
        IFileStorageService fileStorageService,
        IProjectAccessService access,
        IProjectContributorsService contributors,
        ILogger<ProjectsController> logger)
    {
        _context = context;
        _fileStorageService = fileStorageService;
        _access = access;
        _contributors = contributors;
        _logger = logger;
    }

    private string CurrentUserId => User.GetUserId();
    private string? CurrentUserIdOrNull => User.GetUserIdOrNull();

    [HttpGet]
    [AllowAnonymous]
    public async Task<ActionResult<PagedResult<MusicProjectSummaryDto>>> GetProjects(
        [FromQuery] ProjectStatus? status,
        [FromQuery] ProjectType? projectType,
        [FromQuery] string? genre,
        [FromQuery] bool? mine,
        [FromQuery] string? search,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 12)
    {
        var userId = CurrentUserIdOrNull;

        var query = _context.MusicProjects
            .Include(p => p.Owner)
            .Include(p => p.ParentProject)
            .AsQueryable();

        query = query.Where(p => p.IsPublished
            || (userId != null && p.OwnerId == userId)
            || (userId != null && _context.CollaborationRequests.Any(r =>
                r.ProjectId == p.Id && r.RequesterId == userId && r.Status == CollaborationStatus.Accepted)));

        if (mine == true)
        {
            if (userId is null)
            {
                return Unauthorized();
            }

            query = query.Where(p => p.OwnerId == userId);
        }

        if (status.HasValue)
        {
            query = query.Where(p => p.Status == status.Value);
        }

        if (projectType.HasValue)
        {
            query = query.Where(p => p.ProjectType == projectType.Value);
        }

        query = query.WhereGenre(genre);

        if (!string.IsNullOrWhiteSpace(search))
        {
            var s = search.ToLower();
            query = query.Where(p =>
                p.Title.ToLower().Contains(s) ||
                (p.Genre != null && p.Genre.ToLower().Contains(s)) ||
                (p.Description != null && p.Description.ToLower().Contains(s)) ||
                p.Owner!.DisplayName.ToLower().Contains(s));
        }

        var paged = await query
            .OrderByDescending(p => p.CreatedAt)
            .ToPagedResultAsync(page, pageSize);

        return Ok(PagedResult<MusicProjectSummaryDto>.Create(
            paged.Items.Select(ProjectMapper.ToSummaryDto).ToList(),
            paged.TotalCount, paged.Page, paged.PageSize));
    }

    [HttpGet("{id:int}")]
    [AllowAnonymous]
    public async Task<ActionResult<MusicProjectDetailDto>> GetProject(int id)
    {
        var project = await _context.MusicProjects
            .Include(p => p.Owner)
            .Include(p => p.ParentProject)
            .Include(p => p.Assets).ThenInclude(a => a.UploadedBy)
            .FirstOrDefaultAsync(p => p.Id == id);

        if (project is null)
        {
            return NotFound();
        }

        var userId = CurrentUserIdOrNull;
        if (!await _access.CanViewAsync(project, userId))
        {
            return NotFound();
        }

        var dto = ProjectMapper.ToDetailDto(project);

        // Files still being scanned, or rejected (whose reason can name the detected virus), are
        // the uploader's and collaborators' business, not every visitor's.
        if (userId is null || !await _access.IsContributorAsync(project, userId))
        {
            dto.Assets = dto.Assets.Where(a => a.UploadStatus == AssetUploadStatus.Approved).ToList();
        }

        return Ok(dto);
    }

    [HttpGet("{id:int}/derivatives")]
    [AllowAnonymous]
    public async Task<ActionResult<List<MusicProjectSummaryDto>>> GetDerivatives(int id)
    {
        var userId = CurrentUserIdOrNull;

        // Same visibility rule as the project itself, so this can't be used to probe whether
        // an unpublished project id exists.
        var parent = await _context.MusicProjects.FirstOrDefaultAsync(p => p.Id == id);
        if (parent is null || !await _access.CanViewAsync(parent, userId))
        {
            return NotFound();
        }

        var derivatives = await _context.MusicProjects
            .Include(p => p.Owner)
            .Include(p => p.ParentProject)
            .Where(p => p.ParentProjectId == id
                && (p.IsPublished || (userId != null && p.OwnerId == userId)))
            .OrderByDescending(p => p.CreatedAt)
            .ToListAsync();

        return Ok(derivatives.Select(ProjectMapper.ToSummaryDto));
    }

    [HttpGet("{id:int}/contributors")]
    [AllowAnonymous]
    public async Task<ActionResult<List<ContributorDto>>> GetContributors(int id)
    {
        var project = await _context.MusicProjects
            .Include(p => p.Owner)
            .FirstOrDefaultAsync(p => p.Id == id);

        if (project is null)
        {
            return NotFound();
        }

        if (!await _access.CanViewAsync(project, CurrentUserIdOrNull))
        {
            return NotFound();
        }

        var contributors = await _contributors.GetContributorsAsync(project);

        return Ok(contributors);
    }

    [HttpPost]
    [Authorize]
    [RequireConfirmedEmail]
    public async Task<ActionResult<MusicProjectDetailDto>> CreateProject(CreateMusicProjectRequest request)
    {
        var project = new MusicProject
        {
            Title = request.Title,
            Description = request.Description,
            Genre = request.Genre,
            ProjectType = request.ProjectType,
            IsOpenForRemix = request.IsOpenForRemix,
            OwnerId = CurrentUserId
        };

        _context.MusicProjects.Add(project);
        await _context.SaveChangesAsync();
        _logger.LogInformation("Project {ProjectId} created by {UserId}", project.Id, CurrentUserId);

        await _context.Entry(project).Reference(p => p.Owner).LoadAsync();

        return CreatedAtAction(nameof(GetProject), new { id = project.Id }, ProjectMapper.ToDetailDto(project));
    }

    [HttpPost("{id:int}/fork")]
    [Authorize]
    [RequireConfirmedEmail]
    public async Task<ActionResult<MusicProjectDetailDto>> ForkProject(int id, ForkProjectRequest request)
    {
        var source = await _context.MusicProjects
            .Include(p => p.Owner)
            .Include(p => p.Assets).ThenInclude(a => a.UploadedBy)
            .FirstOrDefaultAsync(p => p.Id == id);

        if (source is null)
        {
            return NotFound();
        }

        if (!source.IsPublished || !source.IsOpenForRemix)
        {
            return BadRequest("This project is not open for forking.");
        }

        var fork = new MusicProject
        {
            Title = request.Title,
            Description = request.Description,
            Genre = source.Genre,
            ProjectType = source.ProjectType,
            OwnerId = CurrentUserId,
            ParentProjectId = source.Id,
            DerivationType = request.DerivationType,
            OriginalProjectId = source.OriginalProjectId ?? source.Id,
            OriginalAuthorId = source.OriginalAuthorId ?? source.OwnerId,
            OriginalAuthorDisplayName = source.OriginalAuthorDisplayName ?? source.Owner?.DisplayName ?? string.Empty
        };

        // Forks share FilePath with the source rather than duplicating files on disk (see
        // DeleteProject's "stillReferenced" check), so only assets that have actually cleared
        // the virus scan may be copied into the fork - copying a Scanning or Rejected asset
        // would let the fork serve a file that was never (or never will be) approved on the
        // source project.
        foreach (var asset in source.Assets.Where(a => a.UploadStatus == AssetUploadStatus.Approved))
        {
            fork.Assets.Add(new ProjectAsset
            {
                AssetType = asset.AssetType,
                FileName = asset.FileName,
                FilePath = asset.FilePath,
                ContentType = asset.ContentType,
                FileSizeBytes = asset.FileSizeBytes,
                Notes = asset.Notes,
                UploadedById = asset.UploadedById,
                UploadedAt = asset.UploadedAt,
                UploadStatus = AssetUploadStatus.Approved
            });
        }

        _context.MusicProjects.Add(fork);
        await _context.SaveChangesAsync();
        _logger.LogInformation("Project {ProjectId} forked from {SourceProjectId} by {UserId}", fork.Id, source.Id, CurrentUserId);

        await _context.Entry(fork).Reference(p => p.Owner).LoadAsync();
        await _context.Entry(fork).Reference(p => p.ParentProject).LoadAsync();
        foreach (var asset in fork.Assets)
        {
            await _context.Entry(asset).Reference(a => a.UploadedBy).LoadAsync();
        }

        return CreatedAtAction(nameof(GetProject), new { id = fork.Id }, ProjectMapper.ToDetailDto(fork));
    }

    [HttpPut("{id:int}")]
    [Authorize]
    public async Task<IActionResult> UpdateProject(int id, UpdateMusicProjectRequest request)
    {
        var project = await _context.MusicProjects.FirstOrDefaultAsync(p => p.Id == id);
        if (project is null)
        {
            return NotFound();
        }

        if (!_access.IsOwner(project, CurrentUserId))
        {
            return Forbid();
        }

        project.Title = request.Title;
        project.Description = request.Description;
        project.Genre = request.Genre;
        project.ProjectType = request.ProjectType;
        project.Status = request.Status;
        project.IsOpenForRemix = request.IsOpenForRemix;
        project.UpdatedAt = DateTime.UtcNow;

        await _context.SaveChangesAsync();
        _logger.LogInformation("Project {ProjectId} updated by {UserId}", id, CurrentUserId);
        return NoContent();
    }

    [HttpPost("{id:int}/publish")]
    [Authorize]
    [RequireConfirmedEmail]
    public async Task<IActionResult> PublishProject(int id)
    {
        var project = await _context.MusicProjects.FirstOrDefaultAsync(p => p.Id == id);
        if (project is null)
        {
            return NotFound();
        }

        if (!_access.IsOwner(project, CurrentUserId))
        {
            return Forbid();
        }

        if (!project.IsPublished)
        {
            project.IsPublished = true;
            project.PublishedAt = DateTime.UtcNow;
            project.UpdatedAt = DateTime.UtcNow;
            await _context.SaveChangesAsync();
            _logger.LogInformation("Project {ProjectId} published by {UserId}", id, CurrentUserId);
        }

        return NoContent();
    }

    [HttpPost("{id:int}/unpublish")]
    [Authorize]
    public async Task<IActionResult> UnpublishProject(int id)
    {
        var project = await _context.MusicProjects.FirstOrDefaultAsync(p => p.Id == id);
        if (project is null)
        {
            return NotFound();
        }

        if (!_access.IsOwner(project, CurrentUserId))
        {
            return Forbid();
        }

        if (project.IsPublished)
        {
            project.IsPublished = false;
            project.PublishedAt = null;
            project.UpdatedAt = DateTime.UtcNow;
            await _context.SaveChangesAsync();
            _logger.LogInformation("Project {ProjectId} unpublished by {UserId}", id, CurrentUserId);
        }

        return NoContent();
    }

    [HttpDelete("{id:int}")]
    [Authorize]
    public async Task<IActionResult> DeleteProject(int id)
    {
        var project = await _context.MusicProjects
            .Include(p => p.Assets)
            .FirstOrDefaultAsync(p => p.Id == id);
        if (project is null)
        {
            return NotFound();
        }

        if (!_access.IsOwner(project, CurrentUserId))
        {
            return Forbid();
        }

        var hasDerivatives = await _context.MusicProjects.AnyAsync(p => p.ParentProjectId == id);
        if (hasDerivatives)
        {
            return BadRequest("This project cannot be deleted because other users have forked it.");
        }

        // Capture file paths before the cascade delete removes the rows, since Assets won't
        // be queryable afterward - the DB rows go via cascade, but the physical files don't.
        var filePaths = project.Assets.Select(a => a.FilePath).ToList();

        _context.MusicProjects.Remove(project);
        await _context.SaveChangesAsync();
        _logger.LogInformation("Project {ProjectId} deleted by {UserId}", id, CurrentUserId);

        foreach (var filePath in filePaths)
        {
            // Forking copies the FilePath verbatim rather than duplicating the file on disk,
            // so another project's asset row may still point at this same path - only delete
            // once nothing references it anymore.
            var stillReferenced = await _context.ProjectAssets.AnyAsync(a => a.FilePath == filePath);
            if (!stillReferenced)
            {
                _fileStorageService.DeleteFile(filePath);
            }
        }

        return NoContent();
    }

}
