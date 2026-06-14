using System.Security.Claims;
using daamtavre.api.Data;
using daamtavre.api.DTOs.Projects;
using daamtavre.api.DTOs.Versions;
using daamtavre.api.Models;
using daamtavre.api.Models.Enums;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace daamtavre.api.Controllers;

[ApiController]
[Route("api/projects/{projectId:int}/versions")]
public class ProjectVersionsController : ControllerBase
{
    private readonly ApplicationDbContext _context;

    public ProjectVersionsController(ApplicationDbContext context)
    {
        _context = context;
    }

    private string CurrentUserId => User.FindFirstValue(ClaimTypes.NameIdentifier)!;

    [HttpGet]
    [AllowAnonymous]
    public async Task<ActionResult<List<ProjectVersionSummaryDto>>> GetVersions(int projectId)
    {
        var projectExists = await _context.MusicProjects.AnyAsync(p => p.Id == projectId);
        if (!projectExists)
        {
            return NotFound();
        }

        var versions = await _context.ProjectVersions
            .Include(v => v.CreatedBy)
            .Include(v => v.Assets)
            .Where(v => v.ProjectId == projectId)
            .OrderByDescending(v => v.VersionNumber)
            .ToListAsync();

        return Ok(versions.Select(ToSummaryDto));
    }

    [HttpGet("{versionNumber:int}")]
    [AllowAnonymous]
    public async Task<ActionResult<ProjectVersionDetailDto>> GetVersion(int projectId, int versionNumber)
    {
        var version = await _context.ProjectVersions
            .Include(v => v.CreatedBy)
            .Include(v => v.Assets).ThenInclude(a => a.UploadedBy)
            .FirstOrDefaultAsync(v => v.ProjectId == projectId && v.VersionNumber == versionNumber);

        if (version is null)
        {
            return NotFound();
        }

        return Ok(ToDetailDto(version));
    }

    [HttpGet("{versionNumber:int}/snapshot")]
    [AllowAnonymous]
    public async Task<ActionResult<List<ProjectAssetDto>>> GetVersionSnapshot(int projectId, int versionNumber)
    {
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
                        && a.ProjectVersion != null
                        && a.ProjectVersion.VersionNumber <= versionNumber)
            .OrderBy(a => a.UploadedAt)
            .ToListAsync();

        return Ok(assets.Select(ProjectMapper.ToAssetDto));
    }

    [HttpPost]
    [Authorize]
    public async Task<ActionResult<ProjectVersionDetailDto>> CreateVersion(int projectId, CreateProjectVersionRequest request)
    {
        var project = await _context.MusicProjects.FirstOrDefaultAsync(p => p.Id == projectId);
        if (project is null)
        {
            return NotFound();
        }

        if (!await IsContributorAsync(project))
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

        var nextVersionNumber = await _context.ProjectVersions
            .Where(v => v.ProjectId == projectId)
            .Select(v => v.VersionNumber)
            .DefaultIfEmpty(0)
            .MaxAsync() + 1;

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
        await _context.SaveChangesAsync();

        await _context.Entry(version).Reference(v => v.CreatedBy).LoadAsync();
        foreach (var asset in assets)
        {
            await _context.Entry(asset).Reference(a => a.UploadedBy).LoadAsync();
        }

        return CreatedAtAction(nameof(GetVersion), new { projectId, versionNumber = version.VersionNumber }, ToDetailDto(version, assets));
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

    private static ProjectVersionSummaryDto ToSummaryDto(ProjectVersion version) => new()
    {
        Id = version.Id,
        ProjectId = version.ProjectId,
        VersionNumber = version.VersionNumber,
        Title = version.Title,
        Notes = version.Notes,
        CreatedById = version.CreatedById,
        CreatedByDisplayName = version.CreatedBy?.DisplayName ?? string.Empty,
        CreatedAt = version.CreatedAt,
        AssetCount = version.Assets.Count
    };

    private static ProjectVersionDetailDto ToDetailDto(ProjectVersion version, ICollection<ProjectAsset>? assets = null) => new()
    {
        Id = version.Id,
        ProjectId = version.ProjectId,
        VersionNumber = version.VersionNumber,
        Title = version.Title,
        Notes = version.Notes,
        CreatedById = version.CreatedById,
        CreatedByDisplayName = version.CreatedBy?.DisplayName ?? string.Empty,
        CreatedAt = version.CreatedAt,
        AssetCount = (assets ?? version.Assets).Count,
        Assets = (assets ?? version.Assets).Select(ProjectMapper.ToAssetDto).ToList()
    };
}
