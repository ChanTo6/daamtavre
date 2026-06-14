using System.Security.Claims;
using daamtavre.api.Data;
using daamtavre.api.DTOs.Contributors;
using daamtavre.api.DTOs.Projects;
using daamtavre.api.Models;
using daamtavre.api.Models.Enums;
using daamtavre.api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace daamtavre.api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class ProjectsController : ControllerBase
{
    private readonly ApplicationDbContext _context;
    private readonly IFileStorageService _fileStorageService;

    public ProjectsController(ApplicationDbContext context, IFileStorageService fileStorageService)
    {
        _context = context;
        _fileStorageService = fileStorageService;
    }

    private string CurrentUserId => User.FindFirstValue(ClaimTypes.NameIdentifier)!;
    private string? CurrentUserIdOrNull => User.FindFirstValue(ClaimTypes.NameIdentifier);

    [HttpGet]
    [AllowAnonymous]
    public async Task<ActionResult<List<MusicProjectSummaryDto>>> GetProjects(
        [FromQuery] ProjectStatus? status,
        [FromQuery] ProjectType? projectType,
        [FromQuery] string? genre,
        [FromQuery] bool? mine)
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

        if (!string.IsNullOrWhiteSpace(genre))
        {
            query = query.Where(p => p.Genre == genre);
        }

        var projects = await query
            .OrderByDescending(p => p.CreatedAt)
            .ToListAsync();

        return Ok(projects.Select(ProjectMapper.ToSummaryDto));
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

        if (!await CanViewAsync(project))
        {
            return NotFound();
        }

        return Ok(ProjectMapper.ToDetailDto(project));
    }

    [HttpGet("{id:int}/derivatives")]
    [AllowAnonymous]
    public async Task<ActionResult<List<MusicProjectSummaryDto>>> GetDerivatives(int id)
    {
        var projectExists = await _context.MusicProjects.AnyAsync(p => p.Id == id);
        if (!projectExists)
        {
            return NotFound();
        }

        var userId = CurrentUserIdOrNull;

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

        var acceptedCollaborators = await _context.CollaborationRequests
            .Include(r => r.Requester)
            .Where(r => r.ProjectId == id && r.Status == CollaborationStatus.Accepted)
            .ToListAsync();

        var contributors = new List<ContributorDto>
        {
            new()
            {
                UserId = project.OwnerId,
                DisplayName = project.Owner?.DisplayName ?? string.Empty,
                Role = ContributorRole.Owner,
                ContributingSince = project.CreatedAt
            }
        };

        contributors.AddRange(acceptedCollaborators.Select(r => new ContributorDto
        {
            UserId = r.RequesterId,
            DisplayName = r.Requester?.DisplayName ?? string.Empty,
            Role = ContributorRole.Collaborator,
            ContributingSince = r.RespondedAt ?? r.CreatedAt
        }));

        var assetCounts = await _context.ProjectAssets
            .Where(a => a.ProjectId == id)
            .GroupBy(a => a.UploadedById)
            .Select(g => new { UserId = g.Key, Count = g.Count() })
            .ToDictionaryAsync(g => g.UserId, g => g.Count);

        var versionCounts = await _context.ProjectVersions
            .Where(v => v.ProjectId == id)
            .GroupBy(v => v.CreatedById)
            .Select(g => new { UserId = g.Key, Count = g.Count() })
            .ToDictionaryAsync(g => g.UserId, g => g.Count);

        var commentCounts = await _context.ProjectComments
            .Where(c => c.ProjectId == id)
            .GroupBy(c => c.AuthorId)
            .Select(g => new { UserId = g.Key, Count = g.Count() })
            .ToDictionaryAsync(g => g.UserId, g => g.Count);

        foreach (var contributor in contributors)
        {
            contributor.AssetsUploaded = assetCounts.GetValueOrDefault(contributor.UserId);
            contributor.VersionsCreated = versionCounts.GetValueOrDefault(contributor.UserId);
            contributor.CommentsCount = commentCounts.GetValueOrDefault(contributor.UserId);
        }

        return Ok(contributors.OrderBy(c => c.Role).ThenBy(c => c.ContributingSince));
    }

    [HttpPost]
    [Authorize]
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

        await _context.Entry(project).Reference(p => p.Owner).LoadAsync();

        return CreatedAtAction(nameof(GetProject), new { id = project.Id }, ProjectMapper.ToDetailDto(project));
    }

    [HttpPost("{id:int}/fork")]
    [Authorize]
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

        foreach (var asset in source.Assets)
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
                UploadedAt = asset.UploadedAt
            });
        }

        _context.MusicProjects.Add(fork);
        await _context.SaveChangesAsync();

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

        if (project.OwnerId != CurrentUserId)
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
        return NoContent();
    }

    [HttpPost("{id:int}/publish")]
    [Authorize]
    public async Task<IActionResult> PublishProject(int id)
    {
        var project = await _context.MusicProjects.FirstOrDefaultAsync(p => p.Id == id);
        if (project is null)
        {
            return NotFound();
        }

        if (project.OwnerId != CurrentUserId)
        {
            return Forbid();
        }

        if (!project.IsPublished)
        {
            project.IsPublished = true;
            project.PublishedAt = DateTime.UtcNow;
            project.UpdatedAt = DateTime.UtcNow;
            await _context.SaveChangesAsync();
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

        if (project.OwnerId != CurrentUserId)
        {
            return Forbid();
        }

        if (project.IsPublished)
        {
            project.IsPublished = false;
            project.PublishedAt = null;
            project.UpdatedAt = DateTime.UtcNow;
            await _context.SaveChangesAsync();
        }

        return NoContent();
    }

    [HttpDelete("{id:int}")]
    [Authorize]
    public async Task<IActionResult> DeleteProject(int id)
    {
        var project = await _context.MusicProjects.FirstOrDefaultAsync(p => p.Id == id);
        if (project is null)
        {
            return NotFound();
        }

        if (project.OwnerId != CurrentUserId)
        {
            return Forbid();
        }

        var hasDerivatives = await _context.MusicProjects.AnyAsync(p => p.ParentProjectId == id);
        if (hasDerivatives)
        {
            return BadRequest("This project cannot be deleted because other users have forked it.");
        }

        _context.MusicProjects.Remove(project);
        await _context.SaveChangesAsync();
        return NoContent();
    }

    [HttpPost("{id:int}/assets")]
    [Authorize]
    [RequestSizeLimit(100_000_000)]
    public async Task<ActionResult<ProjectAssetDto>> UploadAsset(int id, [FromForm] UploadAssetRequest request)
    {
        var project = await _context.MusicProjects.FirstOrDefaultAsync(p => p.Id == id);
        if (project is null)
        {
            return NotFound();
        }

        if (!await IsContributorAsync(project))
        {
            return Forbid();
        }

        if (request.File is null || request.File.Length == 0)
        {
            return BadRequest("A file must be provided.");
        }

        var (filePath, fileSize) = await _fileStorageService.SaveFileAsync(request.File, $"projects/{id}");

        var asset = new ProjectAsset
        {
            ProjectId = id,
            AssetType = request.AssetType,
            FileName = request.File.FileName,
            FilePath = filePath,
            ContentType = request.File.ContentType,
            FileSizeBytes = fileSize,
            Notes = request.Notes,
            UploadedById = CurrentUserId
        };

        _context.ProjectAssets.Add(asset);
        project.UpdatedAt = DateTime.UtcNow;
        await _context.SaveChangesAsync();

        await _context.Entry(asset).Reference(a => a.UploadedBy).LoadAsync();

        return CreatedAtAction(nameof(GetProject), new { id }, ProjectMapper.ToAssetDto(asset));
    }

    [HttpGet("{projectId:int}/assets/{assetId:int}/download")]
    [AllowAnonymous]
    public async Task<IActionResult> DownloadAsset(int projectId, int assetId)
    {
        var asset = await _context.ProjectAssets
            .FirstOrDefaultAsync(a => a.Id == assetId && a.ProjectId == projectId);

        if (asset is null)
        {
            return NotFound();
        }

        var fullPath = _fileStorageService.GetFullPath(asset.FilePath);
        if (!System.IO.File.Exists(fullPath))
        {
            return NotFound();
        }

        return PhysicalFile(fullPath, string.IsNullOrEmpty(asset.ContentType) ? "application/octet-stream" : asset.ContentType, asset.FileName);
    }

    private async Task<bool> IsContributorAsync(MusicProject project)
    {
        if (project.OwnerId == CurrentUserId)
        {
            return true;
        }

        return await _context.CollaborationRequests.AnyAsync(r =>
            r.ProjectId == project.Id && r.RequesterId == CurrentUserId && r.Status == CollaborationStatus.Accepted);
    }

    private async Task<bool> CanViewAsync(MusicProject project)
    {
        if (project.IsPublished)
        {
            return true;
        }

        var userId = CurrentUserIdOrNull;
        if (userId is null)
        {
            return false;
        }

        if (project.OwnerId == userId)
        {
            return true;
        }

        return await _context.CollaborationRequests.AnyAsync(r =>
            r.ProjectId == project.Id && r.RequesterId == userId && r.Status == CollaborationStatus.Accepted);
    }
}
