using nClam;

namespace daamtavre.api.Services;

/// <summary>Talks to a clamd daemon over TCP via the INSTREAM protocol. Requires clamd's
/// StreamMaxLength to be configured at least as large as the app's max upload size.</summary>
public class ClamAvVirusScanner : IVirusScanner
{
    private readonly string _host;
    private readonly int _port;
    private readonly TimeSpan _timeout;

    public ClamAvVirusScanner(IConfiguration configuration)
    {
        _host = configuration["ClamAv:Host"] ?? "localhost";
        _port = int.TryParse(configuration["ClamAv:Port"], out var port) ? port : 3310;
        _timeout = TimeSpan.FromSeconds(
            int.TryParse(configuration["ClamAv:TimeoutSeconds"], out var seconds) ? seconds : 30);
    }

    public async Task<ScanResult> ScanAsync(string filePath, CancellationToken cancellationToken = default)
    {
        var clam = new ClamClient(_host, _port)
        {
            MaxStreamSize = 200_000_000
        };

        using var cts = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
        cts.CancelAfter(_timeout);

        await using var stream = File.OpenRead(filePath);
        var result = await clam.SendAndScanFileAsync(stream, cts.Token);

        return result.Result switch
        {
            ClamScanResults.Clean => new ScanResult(true, null),
            ClamScanResults.VirusDetected => new ScanResult(false, result.InfectedFiles?.FirstOrDefault()?.VirusName ?? "Unknown threat"),
            _ => throw new InvalidOperationException($"ClamAV scan did not complete cleanly: {result.Result} - {result.RawResult}")
        };
    }
}
