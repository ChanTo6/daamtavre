namespace daamtavre.api.DTOs.Auth;

public class AuthResponse
{
    public string UserId { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string DisplayName { get; set; } = string.Empty;

    /// <summary>Only populated for native clients (see AuthController.IsNativeClient), which
    /// have no cookie jar and send the token back as an Authorization: Bearer header. Stays
    /// null for browser clients so the JWT remains in an HttpOnly cookie that page scripts -
    /// and therefore an XSS payload - can't read.</summary>
    public string? AccessToken { get; set; }

    /// <summary>Also native-only. Lets the app get a fresh access token without asking for
    /// the password again - a browser doesn't need one because its cookie is refreshed by
    /// the server directly.</summary>
    public string? RefreshToken { get; set; }
}
