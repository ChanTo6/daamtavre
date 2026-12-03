using daasrule.api.Data;
using daasrule.api.DTOs.Projects;
using daasrule.api.DTOs.Versions;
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
[Route("api/projects/{projectId:int}/versions")]
public class ProjectVersionsController : ControllerBase
{
    private readonly ApplicationDbContext _context;
    private readonly IProjectAccessService _access;
    private readonly ILogger<ProjectVersionsController> _logger;

    public ProjectVersionsController(
        ApplicationDbContext context,
        IProjectAccessService access,
        ILogger<ProjectVersionsController> logger)
    {
        _context = context;
        _access = access;
        _logger = logger;
    }

    private string CurrentUserId => User.GetUserId();
    private string? CurrentUserIdOrNull => User.GetUserIdOrNull();

    [HttpGet]
    [AllowAnonymous]
    public async Task<ActionResult<List<ProjectVersionSummaryDto>>> GetVersions(int projectId)
    {
        var project = await _context.MusicProjects.FirstOrDefaultAsync(p => p.Id == projectId);
        if (project is null)
        {
            return NotFound();
        }

        if (!await _access.CanViewAsync(project, CurrentUserIdOrNull))
        {
            return NotFound();
        }

        var versions = await _context.ProjectVersions
            .Include(v => v.CreatedBy)
            .Include(v => v.Assets)
            .Where(v => v.ProjectId == projectId)
            .OrderByDescending(v => v.VersionNumber)
            .ToListAsync();

        return Ok(versions.Select(ProjectVersionMapper.ToSummaryDto));
    }

    [HttpGet("{versionNumber:int}")]
    [AllowAnonymous]
    public async Task<ActionResult<ProjectVersionDetailDto>> GetVersion(int projectId, int versionNumber)
    {
        var project = await _context.MusicProjects.FirstOrDefaultAsync(p => p.Id == projectId);
        if (project is null || !await _access.CanViewAsync(project, CurrentUserIdOrNull))
        {
            return NotFound();
        }

        var version = await _context.ProjectVersions
            .Include(v => v.CreatedBy)
            .Include(v => v.Assets).ThenInclude(a => a.UploadedBy)
            .FirstOrDefaultAsync(v => v.ProjectId == projectId && v.VersionNumber == versionNumber);

        if (version is null)
        {
            return NotFound();
        }

        return Ok(ProjectVersionMapper.ToDetailDto(version));
    }

    [HttpGet("{versionNumber:int}/snapshot")]
    [AllowAnonymous]
    public async Task<ActionResult<List<ProjectAssetDto>>> GetVersionSnapshot(int projectId, int versionNumber)
    {
        var project = await _context.MusicProjects.FirstOrDefaultAsync(p => p.Id == projectId);
        if (project is null || !await _access.CanViewAsync(project, CurrentUserIdOrNull))
        {
            return NotFound();
        }

        var versionExists = await _context.ProjectVersions
            .AnyAsync(v => v.ProjectId == projectId && v.VersionNumber == versionNumber);

        if (!versionExists)
        {
            return NotFound();
        }

        var assets = await _context.ProjectAssets
            .Include(a => a.UploadedBy)
            .Include(a => a.ProjectVersion)
            .Where(a => a.ProjectId == projectId
                        && a.UploadStatus == AssetUploadStatus.Approved
                        && a.ProjectVersion != null
                        && a.ProjectVersion.VersionNumber <= versionNumber)
            .OrderBy(a => a.UploadedAt)
            .ToListAsync();

        return Ok(assets.Select(ProjectMapper.ToAssetDto));
    }

    [HttpPost]
    [Authorize]
    [RequireConfirmedEmail]
    public async Task<ActionResult<ProjectVersionDetailDto>> CreateVersion(int projectId, CreateProjectVersionRequest request)
    {
        var project = await _context.MusicProjects.FirstOrDefaultAsync(p => p.Id == projectId);
        if (project is null)
        {
            return NotFound();
        }

        if (!await _access.IsContributorAsync(project, CurrentUserId))
        {
            return Forbid();
        }

        var assets = await _context.ProjectAssets
            .Where(a => a.ProjectId == projectId && request.AssetIds.Contains(a.Id))
            .ToListAsync();

        if (assets.Count != request.AssetIds.Distinct().Count())
        {
            return BadRequest("One or more assets were not found in this project.");
        }

        if (assets.Any(a => a.ProjectVersionId.HasValue))
        {
            return BadRequest("One or more assets are already part of a version.");
        }

        // A version is what other people browse, so it may only contain files that passed the scan.
        if (assets.Any(a => a.UploadStatus != AssetUploadStatus.Approved))
        {
            return BadRequest("Only files that have passed the virus scan can be added to a version.");
        }

        // MAX over a nullable column is NULL on an empty set; DefaultIfEmpty(0).Max() looks
        // equivalent but SQL databases can't translate it (only the in-memory test provider can).
        var nextVersionNumber = (await _context.ProjectVersions
            .Where(v => v.ProjectId == projectId)
            .MaxAsync(v => (int?)v.VersionNumber) ?? 0) + 1;

        var version = new ProjectVersion
        {
            ProjectId = projectId,
            VersionNumber = nextVersionNumber,
            Title = request.Title,
            Notes = request.Notes,
            CreatedById = CurrentUserId
        };

        foreach (var asset in assets)
        {
            asset.ProjectVersion = version;
        }

        _context.ProjectVersions.Add(version);
        try
        {
            await _context.SaveChangesAsync();
        }
        catch (DbUpdateException ex) when (ex.IsUniqueViolation())
        {
            // Another contributor created a version at the same moment and took this number.
            return Conflict("Someone else just created a version. Try again.");
        }

        _logger.LogInformation(
            "Version {VersionNumber} created on project {ProjectId} by {UserId} with {AssetCount} asset(s)",
            version.VersionNumber, projectId, CurrentUserId, assets.Count);

        await _context.Entry(version).Reference(v => v.CreatedBy).LoadAsync();
        foreach (var asset in assets)
        {
            await _context.Entry(asset).Reference(a => a.UploadedBy).LoadAsync();
        }

        return CreatedAtAction(nameof(GetVersion), new { projectId, versionNumber = version.VersionNumber }, ProjectVersionMapper.ToDetailDto(version, assets));
    }
}
