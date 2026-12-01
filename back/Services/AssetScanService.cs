using daamtavre.api.Data;
using daamtavre.api.Hubs;
using daamtavre.api.Models.Enums;
using Hangfire;
using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;

namespace daamtavre.api.Services;

public class AssetScanService
{
    public const string AssetStatusChangedEventName = "AssetStatusChanged";

    private readonly ApplicationDbContext _context;
    private readonly IFileStorageService _fileStorageService;
    private readonly IVirusScanner _virusScanner;
    private readonly IHubContext<UploadStatusHub> _hub;
    private readonly ILogger<AssetScanService> _logger;

    public AssetScanService(
        ApplicationDbContext context,
        IFileStorageService fileStorageService,
        IVirusScanner virusScanner,
        IHubContext<UploadStatusHub> hub,
        ILogger<AssetScanService> logger)
    {
        _context = context;
        _fileStorageService = fileStorageService;
        _virusScanner = virusScanner;
        _hub = hub;
        _logger = logger;
    }

    [AutomaticRetry(Attempts = 3, DelaysInSeconds = [10, 30, 60])]
    public async Task ScanAsync(int assetId)
    {
        var asset = await _context.ProjectAssets.FirstOrDefaultAsync(a => a.Id == assetId);
        if (asset is null)
        {
            _logger.LogWarning("AssetScanService: asset {AssetId} no longer exists, skipping scan.", assetId);
            return;
        }

        var fullPath = _fileStorageService.GetFullPath(asset.FilePath);
        ScanResult result;
        try
        {
            result = await _virusScanner.ScanAsync(fullPath);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Virus scan failed for asset {AssetId}; will retry via Hangfire.", assetId);
            throw;
        }

        if (result.IsClean)
        {
            asset.UploadStatus = AssetUploadStatus.Approved;
        }
        else
        {
            asset.UploadStatus = AssetUploadStatus.Rejected;
            asset.RejectionReason = $"Virus detected: {result.ThreatName}";
            _fileStorageService.DeleteFile(asset.FilePath);
        }

        await _context.SaveChangesAsync();

        await _hub.Clients.User(asset.UploadedById).SendAsync(AssetStatusChangedEventName, new
        {
            assetId = asset.Id,
            projectId = asset.ProjectId,
            uploadStatus = asset.UploadStatus,
            rejectionReason = asset.RejectionReason,
        });
    }

    /// <summary>Recurring job (registered in Program.cs) that catches assets left in Scanning
    /// forever because the Hangfire job exhausted its retries (e.g. clamd was down for an
    /// extended outage) - without this they'd sit unscanned and undownloadable indefinitely.</summary>
    public async Task RecoverStuckScansAsync()
    {
        var cutoff = DateTime.UtcNow.AddMinutes(-30);
        var stuckAssets = await _context.ProjectAssets
            .Where(a => a.UploadStatus == AssetUploadStatus.Scanning && a.UploadedAt < cutoff)
            .ToListAsync();

        foreach (var asset in stuckAssets)
        {
            _logger.LogWarning(
                "Asset {AssetId} has been stuck in Scanning since {UploadedAt}; marking as rejected so the uploader can retry.",
                asset.Id, asset.UploadedAt);

            asset.UploadStatus = AssetUploadStatus.Rejected;
            asset.RejectionReason = "Scan could not complete in time. Please try uploading again.";
            _fileStorageService.DeleteFile(asset.FilePath);
        }

        if (stuckAssets.Count == 0)
        {
            return;
        }

        await _context.SaveChangesAsync();

        foreach (var asset in stuckAssets)
        {
            await _hub.Clients.User(asset.UploadedById).SendAsync(AssetStatusChangedEventName, new
            {
                assetId = asset.Id,
                projectId = asset.ProjectId,
                uploadStatus = asset.UploadStatus,
                rejectionReason = asset.RejectionReason,
            });
        }
    }
}
