using System.ComponentModel.DataAnnotations;

namespace daamtavre.api.DTOs.Auth;

public class RefreshRequest
{
    [Required]
    public string RefreshToken { get; set; } = string.Empty;
}

public class LogoutRequest
{
    /// <summary>Optional: browsers have no refresh token to surrender. Native clients should
    /// send theirs so it is revoked server-side rather than merely forgotten locally.</summary>
    public string? RefreshToken { get; set; }
}

public class ForgotPasswordRequest
{
    [Required, EmailAddress]
    public string Email { get; set; } = string.Empty;
}

public class ResetPasswordRequest
{
    [Required, EmailAddress]
    public string Email { get; set; } = string.Empty;

    [Required]
    public string Token { get; set; } = string.Empty;

    [Required, MinLength(8)]
    public string NewPassword { get; set; } = string.Empty;
}

public class DeleteAccountRequest
{
    /// <summary>Re-authenticating makes a stolen access token useless for wiping an account,
    /// which is the whole point of asking again for something this irreversible.</summary>
    [Required]
    public string Password { get; set; } = string.Empty;

    /// <summary>The app makes the user type this, so a mis-tap can't destroy an account.</summary>
    [Required]
    public string Confirmation { get; set; } = string.Empty;
}
