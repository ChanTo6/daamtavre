using daasrule.api.Data;
using daasrule.api.DTOs.Projects;
using daasrule.api.Extensions;
using daasrule.api.Filters;
using daasrule.api.Models;
using daasrule.api.Models.Enums;
using daasrule.api.Services;
using Hangfire;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;

namespace daasrule.api.Controllers;

// Split out of ProjectsController, which had grown into a god-class mixing project CRUD
// with asset upload/download concerns. Routes are unchanged ("api/projects/{id}/assets...")
// so this is purely an internal reorganization, not an API contract change.
[ApiController]
[Route("api/projects")]
public class ProjectAssetsController : ControllerBase
{
    private const int MaxStoredFileNameLength = 255;

    // Long enough to listen to a whole track and seek around in it (each seek is a fresh
    // range request carrying the same token); the app asks for a new one on every play.
    private static readonly TimeSpan StreamTokenLifetime = TimeSpan.FromHours(2);

    private readonly ApplicationDbContext _context;
    private readonly IFileStorageService _fileStorageService;
    private readonly IProjectAccessService _access;
    private readonly ILogger<ProjectAssetsController> _logger;
    private readonly ITimeLimitedDataProtector _streamTokens;

    public ProjectAssetsController(
        ApplicationDbContext context,
        IFileStorageService fileStorageService,
        IProjectAccessService access,
        ILogger<ProjectAssetsController> logger,
        IDataProtectionProvider dataProtection)
    {
        _context = context;
        _fileStorageService = fileStorageService;
        _access = access;
        _logger = logger;
        _streamTokens = dataProtection.CreateProtector("daasrule.assets.stream").ToTimeLimitedDataProtector();
    }

    private string CurrentUserId => User.GetUserId();
    private string? CurrentUserIdOrNull => User.GetUserIdOrNull();

    [HttpPost("{id:int}/assets")]
    [Authorize]
    [RequireConfirmedEmail]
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
                _logger.LogWarning(
                    "Upload rejected for project {ProjectId} by {UserId}: content does not match extension {Extension}",
                    id, CurrentUserId, extension);
                return BadRequest("The file's content doesn't match its extension.");
            }
        }

        if (await GetStorageUsageAsync() + request.File.Length > AssetTypeRules.MaxTotalBytesPerUser)
        {
            return QuotaExceeded();
        }

        var (filePath, fileSize) = await _fileStorageService.SaveFileAsync(request.File, $"projects/{id}");

        var asset = new ProjectAsset
        {
            ProjectId = id,
            AssetType = request.AssetType,
            FileName = SanitizeFileName(request.File.FileName, extension),
            FilePath = filePath,
            ContentType = AssetTypeRules.GetContentType(extension),
            FileSizeBytes = fileSize,
            Notes = request.Notes,
            UploadedById = CurrentUserId,
            UploadStatus = AssetUploadStatus.Scanning
        };

        _context.ProjectAssets.Add(asset);
        project.UpdatedAt = DateTime.UtcNow;
        await _context.SaveChangesAsync();

        // Re-checked after the insert: parallel uploads each pass the first check against the
        // same old total. If the committed total is now over the limit this upload backs out.
        if (await GetStorageUsageAsync() > AssetTypeRules.MaxTotalBytesPerUser)
        {
            _context.ProjectAssets.Remove(asset);
            await _context.SaveChangesAsync();
            _fileStorageService.DeleteFile(filePath);
            _logger.LogWarning("Upload by {UserId} backed out: concurrent uploads exceeded the storage quota", CurrentUserId);
            return QuotaExceeded();
        }

        _logger.LogInformation(
            "Asset {AssetId} uploaded to project {ProjectId} by {UserId} ({AssetType}, {FileSizeBytes} bytes)",
            asset.Id, id, CurrentUserId, request.AssetType, fileSize);

        await _context.Entry(asset).Reference(a => a.UploadedBy).LoadAsync();

        BackgroundJob.Enqueue<AssetScanService>(s => s.ScanAsync(asset.Id));

        return CreatedAtAction(nameof(ProjectsController.GetProject), "Projects", new { id }, ProjectMapper.ToAssetDto(asset));
    }

    [HttpGet("{projectId:int}/assets/{assetId:int}/download")]
    [AllowAnonymous]
    [EnableRateLimiting("download")]
    public async Task<IActionResult> DownloadAsset(int projectId, int assetId)
    {
        var servable = await FindServableAssetAsync(projectId, assetId, CurrentUserIdOrNull);
        if (servable is null)
        {
            return NotFound();
        }

        var (asset, fullPath) = servable.Value;

        // Content type re-derived from the stored path rather than the saved ContentType column:
        // rows written before the upload fix hold whatever the client claimed.
        return PhysicalFile(
            fullPath,
            AssetTypeRules.GetContentType(Path.GetExtension(asset.FilePath)),
            asset.FileName,
            enableRangeProcessing: true);
    }

    /// <summary>Issues a token for <see cref="StreamAsset"/>. Same visibility rules as a
    /// download, checked here with the caller's own credentials; only audio is playable.</summary>
    [HttpGet("{projectId:int}/assets/{assetId:int}/stream-token")]
    [AllowAnonymous]
    [EnableRateLimiting("download")]
    public async Task<ActionResult<AssetStreamTokenDto>> GetStreamToken(int projectId, int assetId)
    {
        var userId = CurrentUserIdOrNull;
        var servable = await FindServableAssetAsync(projectId, assetId, userId);
        if (servable is null || !AssetTypeRules.IsAudioExtension(Path.GetExtension(servable.Value.Asset.FilePath)))
        {
            return NotFound();
        }

        var expiresAt = DateTimeOffset.UtcNow.Add(StreamTokenLifetime);
        var token = _streamTokens.Protect($"{projectId}:{assetId}:{userId}", expiresAt);

        Response.Headers.CacheControl = "no-store";
        return new AssetStreamTokenDto { Token = token, ExpiresAt = expiresAt };
    }

    /// <summary>Serves an audio asset inline, with range support so players can start before
    /// the whole file arrives and seek. Authorised by the token alone, but every request still
    /// re-runs the visibility check for the user it was issued to: a project made private or an
    /// asset taken down stops playing straight away rather than when the token expires.</summary>
    [HttpGet("{projectId:int}/assets/{assetId:int}/stream")]
    [AllowAnonymous]
    [EnableRateLimiting("stream")]
    public async Task<IActionResult> StreamAsset(int projectId, int assetId, [FromQuery] string? token)
    {
        if (string.IsNullOrEmpty(token))
        {
            return NotFound();
        }

        string payload;
        try
        {
            payload = _streamTokens.Unprotect(token);
        }
        catch (System.Security.Cryptography.CryptographicException)
        {
            // Expired, tampered with, or minted with keys this server no longer has.
            return NotFound();
        }

        var parts = payload.Split(':', 3);
        if (parts.Length != 3 || parts[0] != projectId.ToString() || parts[1] != assetId.ToString())
        {
            return NotFound();
        }

        var userId = string.IsNullOrEmpty(parts[2]) ? null : parts[2];
        var servable = await FindServableAssetAsync(projectId, assetId, userId);
        if (servable is null || !AssetTypeRules.IsAudioExtension(Path.GetExtension(servable.Value.Asset.FilePath)))
        {
            return NotFound();
        }

        var (asset, fullPath) = servable.Value;
        Response.Headers.CacheControl = "private, no-store";
        return PhysicalFile(
            fullPath,
            AssetTypeRules.GetContentType(Path.GetExtension(asset.FilePath)),
            enableRangeProcessing: true);
    }

    /// <summary>The asset if <paramref name="userId"/> (null = anonymous) may see it, it has
    /// passed scanning and its file is on disk; otherwise null, which callers turn into a 404
    /// so as not to reveal that a hidden project or asset exists.</summary>
    private async Task<(ProjectAsset Asset, string FullPath)?> FindServableAssetAsync(int projectId, int assetId, string? userId)
    {
        var project = await _context.MusicProjects.FirstOrDefaultAsync(p => p.Id == projectId);
        if (project is null || !await _access.CanViewAsync(project, userId))
        {
            return null;
        }

        var asset = await _context.ProjectAssets
            .FirstOrDefaultAsync(a => a.Id == assetId && a.ProjectId == projectId);
        if (asset is null || asset.UploadStatus != AssetUploadStatus.Approved)
        {
            return null;
        }

        var fullPath = _fileStorageService.GetFullPath(asset.FilePath);
        return System.IO.File.Exists(fullPath) ? (asset, fullPath) : null;
    }

    private Task<long> GetStorageUsageAsync() =>
        _context.ProjectAssets
            .Where(a => a.UploadedById == CurrentUserId && a.UploadStatus != AssetUploadStatus.Rejected)
            .SumAsync(a => a.FileSizeBytes);

    private BadRequestObjectResult QuotaExceeded() =>
        BadRequest($"You've reached your {AssetTypeRules.MaxTotalBytesPerUser / 1_000_000}MB storage quota. Delete some files or contact support to free up space.");

    /// <summary>The client's file name is only ever a display label, but it is still untrusted:
    /// strip any directory part and control characters, and cap the length.</summary>
    private static string SanitizeFileName(string clientFileName, string extension)
    {
        var name = new string(Path.GetFileName(clientFileName).Where(c => !char.IsControl(c)).ToArray()).Trim();
        if (string.IsNullOrEmpty(name))
        {
            name = $"file{extension}";
        }

        return name.Length <= MaxStoredFileNameLength
            ? name
            : name[..(MaxStoredFileNameLength - extension.Length)] + extension;
    }
}
