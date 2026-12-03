using System.ComponentModel.DataAnnotations;

namespace daasrule.api.DTOs.Auth;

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

public class ChangePasswordRequest
{
    [Required]
    public string CurrentPassword { get; set; } = string.Empty;

    [Required, MinLength(8)]
    public string NewPassword { get; set; } = string.Empty;
}

public class ConfirmEmailRequest
{
    [Required]
    public string UserId { get; set; } = string.Empty;

    [Required]
    public string Token { get; set; } = string.Empty;
}

/// <summary>Second step of a 2FA login: the token from the first step plus either a code from
/// the authenticator app or one of the recovery codes.</summary>
public class TwoFactorLoginRequest
{
    [Required]
    public string TwoFactorToken { get; set; } = string.Empty;

    [MaxLength(10)]
    public string? Code { get; set; }

    [MaxLength(20)]
    public string? RecoveryCode { get; set; }
}

public class EnableTwoFactorRequest
{
    [Required, MaxLength(10)]
    public string Code { get; set; } = string.Empty;
}

public class DisableTwoFactorRequest
{
    [Required]
    public string Password { get; set; } = string.Empty;
}

public class TwoFactorStatusResponse
{
    public bool Enabled { get; set; }
    public int RecoveryCodesLeft { get; set; }
}

public class TwoFactorSetupResponse
{
    /// <summary>For typing into the authenticator app by hand.</summary>
    public string SharedKey { get; set; } = string.Empty;

    /// <summary>otpauth:// link that authenticator apps open directly.</summary>
    public string AuthenticatorUri { get; set; } = string.Empty;
}

public class TwoFactorRecoveryCodesResponse
{
    public IReadOnlyList<string> RecoveryCodes { get; set; } = [];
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
