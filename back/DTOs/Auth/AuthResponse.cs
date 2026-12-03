namespace daasrule.api.DTOs.Auth;

public class AuthResponse
{
    public string UserId { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string DisplayName { get; set; } = string.Empty;

    public bool EmailConfirmed { get; set; }
    public bool TwoFactorEnabled { get; set; }
    public bool IsModerator { get; set; }

    /// <summary>True when the password was right but the account has 2FA on: no session is
    /// issued yet. The client sends TwoFactorToken with a code to /api/auth/login/2fa.</summary>
    public bool RequiresTwoFactor { get; set; }
    public string? TwoFactorToken { get; set; }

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
