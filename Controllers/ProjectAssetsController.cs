using daamtavre.api.Data;
using daamtavre.api.DTOs.Projects;
using daamtavre.api.Extensions;
using daamtavre.api.Models;
using daamtavre.api.Models.Enums;
using daamtavre.api.Services;
using Hangfire;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;

namespace daamtavre.api.Controllers;

// Split out of ProjectsController, which had grown into a god-class mixing project CRUD
// with asset upload/download concerns. Routes are unchanged ("api/projects/{id}/assets...")
// so this is purely an internal reorganization, not an API contract change.
[ApiController]
[Route("api/projects")]
public class ProjectAssetsController : ControllerBase
{
    private readonly ApplicationDbContext _context;
    private readonly IFileStorageService _fileStorageService;
    private readonly IProjectAccessService _access;

    public ProjectAssetsController(ApplicationDbContext context, IFileStorageService fileStorageService, IProjectAccessService access)
    {
        _context = context;
        _fileStorageService = fileStorageService;
        _access = access;
    }

    private string CurrentUserId => User.GetUserId();
    private string? CurrentUserIdOrNull => User.GetUserIdOrNull();

    [HttpPost("{id:int}/assets")]
    [Authorize]
    [RequestSizeLimit(50_000_000)]
    [EnableRateLimiting("upload")]
    public async Task<ActionResult<ProjectAssetDto>> UploadAsset(int id, [FromForm] UploadAssetRequest request)
    {
        var project = await _context.MusicProjects.FirstOrDefaultAsync(p => p.Id == id);
        if (project is null)
        {
            return NotFound();
        }

        if (!await _access.IsContributorAsync(project, CurrentUserId))
        {
            return Forbid();
        }

        if (request.File is null || request.File.Length == 0)
        {
            return BadRequest("A file must be provided.");
        }

        if (!AssetTypeRules.IsAssetTypeAllowed(request.AssetType))
        {
            return BadRequest($"'{request.AssetType}' assets are not allowed.");
        }

        var extension = Path.GetExtension(request.File.FileName);
        if (string.IsNullOrEmpty(extension) || !AssetTypeRules.IsExtensionAllowed(request.AssetType, extension))
        {
            var allowed = string.Join(", ", AssetTypeRules.GetAllowedExtensions(request.AssetType));
            return BadRequest($"Unsupported file type for {request.AssetType} assets. Allowed extensions: {allowed}");
        }

        var maxFileSize = AssetTypeRules.GetMaxFileSizeBytes(request.AssetType);
        if (request.File.Length > maxFileSize)
        {
            return BadRequest($"File exceeds the {maxFileSize / 1_000_000}MB limit for {request.AssetType} assets.");
        }

        await using (var fileStream = request.File.OpenReadStream())
        {
            if (!FileSignatureValidator.MatchesExtension(fileStream, extension))
            {
                return BadRequest("The file's content doesn't match its extension.");
            }
        }

        var currentUsage = await _context.ProjectAssets
            .Where(a => a.UploadedById == CurrentUserId && a.UploadStatus != AssetUploadStatus.Rejected)
            .SumAsync(a => a.FileSizeBytes);
        if (currentUsage + request.File.Length > AssetTypeRules.MaxTotalBytesPerUser)
        {
            return BadRequest($"You've reached your {AssetTypeRules.MaxTotalBytesPerUser / 1_000_000}MB storage quota. Delete some files or contact support to free up space.");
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
            UploadedById = CurrentUserId,
            UploadStatus = AssetUploadStatus.Scanning
        };

        _context.ProjectAssets.Add(asset);
        project.UpdatedAt = DateTime.UtcNow;
        await _context.SaveChangesAsync();

        await _context.Entry(asset).Reference(a => a.UploadedBy).LoadAsync();

        BackgroundJob.Enqueue<AssetScanService>(s => s.ScanAsync(asset.Id));

        return CreatedAtAction(nameof(ProjectsController.GetProject), "Projects", new { id }, ProjectMapper.ToAssetDto(asset));
    }

    [HttpGet("{projectId:int}/assets/{assetId:int}/download")]
    [AllowAnonymous]
    [EnableRateLimiting("download")]
    public async Task<IActionResult> DownloadAsset(int projectId, int assetId)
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

        var asset = await _context.ProjectAssets
            .FirstOrDefaultAsync(a => a.Id == assetId && a.ProjectId == projectId);

        if (asset is null)
        {
            return NotFound();
        }

        if (asset.UploadStatus != AssetUploadStatus.Approved)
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
}
