namespace daamtavre.api.Services;

/// <summary>Used when ClamAv:Host is not configured, so the upload pipeline (statuses, Hangfire
/// job, SignalR notifications) works end-to-end before a real clamd instance is wired in. Approves
/// everything without scanning - do not run this in production.</summary>
public class NullVirusScanner : IVirusScanner
{
    private readonly ILogger<NullVirusScanner> _logger;

    public NullVirusScanner(ILogger<NullVirusScanner> logger)
    {
        _logger = logger;
    }

    public Task<ScanResult> ScanAsync(string filePath, CancellationToken cancellationToken = default)
    {
        _logger.LogWarning("ClamAV is not configured - {FilePath} was approved without being scanned for malware.", filePath);
        return Task.FromResult(new ScanResult(true, null));
    }
}
