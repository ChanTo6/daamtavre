namespace daamtavre.api.Services;

public record ScanResult(bool IsClean, string? ThreatName);

public interface IVirusScanner
{
    Task<ScanResult> ScanAsync(string filePath, CancellationToken cancellationToken = default);
}
