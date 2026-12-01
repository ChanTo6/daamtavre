namespace daamtavre.api.Configuration;

public class JwtSettings
{
    public const string SectionName = "Jwt";

    public string Issuer { get; set; } = string.Empty;
    public string Audience { get; set; } = string.Empty;
    public string Key { get; set; } = string.Empty;
    public int ExpiryMinutes { get; set; } = 60;

    /// <summary>How long a refresh token stays valid. Long enough that a phone the user opens
    /// weekly stays signed in, short enough that an abandoned device eventually stops being a
    /// way in. Tokens rotate on every use, so this is an idle timeout, not a hard cap.</summary>
    public int RefreshTokenDays { get; set; } = 30;
}
