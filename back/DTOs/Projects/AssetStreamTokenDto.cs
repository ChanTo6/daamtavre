namespace daasrule.api.DTOs.Projects;

/// <summary>A short-lived, single-asset token for the stream endpoint. Players (the native
/// audio engine, the browser's audio element) cannot attach an Authorization header, so the
/// caller's right to hear the file travels in the URL instead, limited to this one asset
/// and to <see cref="ExpiresAt"/>.</summary>
public class AssetStreamTokenDto
{
    public string Token { get; set; } = string.Empty;
    public DateTimeOffset ExpiresAt { get; set; }
}
