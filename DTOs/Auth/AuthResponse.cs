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
}
