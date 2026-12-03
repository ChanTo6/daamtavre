using daasrule.api.Constants;
using daasrule.api.DTOs.Auth;
using daasrule.api.Extensions;
using daasrule.api.Models;
using daasrule.api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace daasrule.api.Controllers;

/// <summary>Account lifecycle that sits outside login/logout: refresh, password reset, email
/// confirmation, two-factor authentication and deletion.</summary>
[ApiController]
[Route("api/account")]
public class AccountController : ControllerBase
{
    /// <summary>The app asks the user to type this before deleting. Deliberately not
    /// localized on the server - the client sends back exactly what it asked for.</summary>
    public const string DeleteConfirmationPhrase = "DELETE";

    private const string AuthenticatorIssuer = "Daasrule";
    private const int RecoveryCodeCount = 10;

    private readonly UserManager<ApplicationUser> _userManager;
    private readonly SignInManager<ApplicationUser> _signInManager;
    private readonly IRefreshTokenService _refreshTokens;
    private readonly IAccountDeletionService _deletion;
    private readonly AccountEmailService _accountEmails;
    private readonly ITokenRevocationService _revocations;
    private readonly ILogger<AccountController> _logger;

    public AccountController(
        UserManager<ApplicationUser> userManager,
        SignInManager<ApplicationUser> signInManager,
        IRefreshTokenService refreshTokens,
        IAccountDeletionService deletion,
        AccountEmailService accountEmails,
        ITokenRevocationService revocations,
        ILogger<AccountController> logger)
    {
        _userManager = userManager;
        _signInManager = signInManager;
        _refreshTokens = refreshTokens;
        _deletion = deletion;
        _accountEmails = accountEmails;
        _revocations = revocations;
        _logger = logger;
    }

    /// <summary>Exchanges a refresh token for a new access token, rotating the refresh token.
    /// Anonymous by necessity - the access token it replaces has usually already expired.</summary>
    [HttpPost("refresh")]
    [AllowAnonymous]
    [IgnoreAntiforgeryToken]
    [EnableRateLimiting("auth")]
    public async Task<ActionResult<AuthResponse>> Refresh(RefreshRequest request)
    {
        var result = await _refreshTokens.RedeemAsync(request.RefreshToken);
        if (result is null)
        {
            _logger.LogInformation("Refresh token rejected from {RemoteIp}", HttpContext.Connection.RemoteIpAddress);
            return Unauthorized("That session has expired. Please sign in again.");
        }

        return Ok(new AuthResponse
        {
            UserId = result.User.Id,
            Email = result.User.Email!,
            DisplayName = result.User.DisplayName,
            EmailConfirmed = result.User.EmailConfirmed,
            TwoFactorEnabled = result.User.TwoFactorEnabled,
            IsModerator = await _userManager.IsInRoleAsync(result.User, AppRoles.Admin),
            AccessToken = result.AccessToken,
            RefreshToken = result.RefreshToken,
        });
    }

    /// <summary>Starts a password reset. Always reports success: telling the caller whether
    /// an address is registered would turn this into an account-enumeration oracle.</summary>
    [HttpPost("forgot-password")]
    [AllowAnonymous]
    [IgnoreAntiforgeryToken]
    [EnableRateLimiting("auth")]
    public async Task<IActionResult> ForgotPassword(ForgotPasswordRequest request)
    {
        var user = await _userManager.FindByEmailAsync(request.Email);

        if (user is not null && !user.IsDeleted)
        {
            await _accountEmails.SendPasswordResetAsync(user);
            _logger.LogInformation("Password reset requested for user {UserId}", user.Id);
        }
        else
        {
            _logger.LogInformation(
                "Password reset requested for an address with no active account, from {RemoteIp}",
                HttpContext.Connection.RemoteIpAddress);
        }

        return Accepted();
    }

    [HttpPost("reset-password")]
    [AllowAnonymous]
    [IgnoreAntiforgeryToken]
    [EnableRateLimiting("auth")]
    public async Task<IActionResult> ResetPassword(ResetPasswordRequest request)
    {
        var user = await _userManager.FindByEmailAsync(request.Email);
        if (user is null || user.IsDeleted)
        {
            // Same response as a bad token, for the same enumeration reason.
            return BadRequest("That reset link is invalid or has expired.");
        }

        var result = await _userManager.ResetPasswordAsync(user, request.Token, request.NewPassword);
        if (!result.Succeeded)
        {
            _logger.LogInformation("Password reset failed for user {UserId}: {ErrorCodes}",
                user.Id, string.Join(", ", result.Errors.Select(e => e.Code)));
            return BadRequest(result.Errors.Select(e => e.Description));
        }

        // A reset is how someone recovers a compromised account, so every existing session
        // has to end with it - including whatever the attacker is currently holding. The
        // security stamp alone does nothing here (nothing validates it against a JWT), so
        // the revocation list is what actually cuts them off.
        await _userManager.UpdateSecurityStampAsync(user);
        _revocations.RevokeTokensIssuedBefore(user.Id);
        await _refreshTokens.RevokeAllForUserAsync(user.Id);

        _logger.LogInformation("Password reset completed for user {UserId}", user.Id);

        return NoContent();
    }

    /// <summary>Opened from the emailed link. Anonymous: the link may be opened on a device
    /// where the user isn't signed in.</summary>
    [HttpPost("confirm-email")]
    [AllowAnonymous]
    [IgnoreAntiforgeryToken]
    [EnableRateLimiting("auth")]
    public async Task<IActionResult> ConfirmEmail(ConfirmEmailRequest request)
    {
        var user = await _userManager.FindByIdAsync(request.UserId);
        if (user is null || user.IsDeleted)
        {
            return BadRequest("That confirmation link is invalid or has expired.");
        }

        if (user.EmailConfirmed)
        {
            return NoContent();
        }

        var result = await _userManager.ConfirmEmailAsync(user, request.Token);
        if (!result.Succeeded)
        {
            _logger.LogInformation("Email confirmation failed for user {UserId}", user.Id);
            return BadRequest("That confirmation link is invalid or has expired.");
        }

        _logger.LogInformation("Email confirmed for user {UserId}", user.Id);
        return NoContent();
    }

    [HttpPost("resend-confirmation")]
    [Authorize]
    [EnableRateLimiting("auth")]
    public async Task<IActionResult> ResendConfirmation()
    {
        var user = await _userManager.FindByIdAsync(User.GetUserId());
        if (user is null || user.IsDeleted)
        {
            return NotFound();
        }

        if (!user.EmailConfirmed)
        {
            await _accountEmails.SendEmailConfirmationAsync(user);
            _logger.LogInformation("Confirmation email re-sent for user {UserId}", user.Id);
        }

        return Accepted();
    }

    [HttpGet("2fa")]
    [Authorize]
    public async Task<ActionResult<TwoFactorStatusResponse>> GetTwoFactorStatus()
    {
        var user = await _userManager.FindByIdAsync(User.GetUserId());
        if (user is null || user.IsDeleted)
        {
            return NotFound();
        }

        return Ok(new TwoFactorStatusResponse
        {
            Enabled = user.TwoFactorEnabled,
            RecoveryCodesLeft = user.TwoFactorEnabled ? await _userManager.CountRecoveryCodesAsync(user) : 0,
        });
    }

    /// <summary>First step of turning 2FA on: a new authenticator key for the app to add.
    /// Nothing is enforced until /2fa/enable proves the app produces valid codes.</summary>
    [HttpPost("2fa/setup")]
    [Authorize]
    [EnableRateLimiting("auth")]
    public async Task<ActionResult<TwoFactorSetupResponse>> SetUpTwoFactor()
    {
        var user = await _userManager.FindByIdAsync(User.GetUserId());
        if (user is null || user.IsDeleted)
        {
            return NotFound();
        }

        if (user.TwoFactorEnabled)
        {
            return BadRequest("Two-factor authentication is already on. Turn it off first to set up a new app.");
        }

        await _userManager.ResetAuthenticatorKeyAsync(user);
        var key = (await _userManager.GetAuthenticatorKeyAsync(user))!;

        var label = Uri.EscapeDataString($"{AuthenticatorIssuer}:{user.Email}");
        var issuer = Uri.EscapeDataString(AuthenticatorIssuer);

        return Ok(new TwoFactorSetupResponse
        {
            SharedKey = key,
            AuthenticatorUri = $"otpauth://totp/{label}?secret={key}&issuer={issuer}&digits=6",
        });
    }

    [HttpPost("2fa/enable")]
    [Authorize]
    [EnableRateLimiting("auth")]
    public async Task<ActionResult<TwoFactorRecoveryCodesResponse>> EnableTwoFactor(EnableTwoFactorRequest request)
    {
        var user = await _userManager.FindByIdAsync(User.GetUserId());
        if (user is null || user.IsDeleted)
        {
            return NotFound();
        }

        if (user.TwoFactorEnabled)
        {
            return BadRequest("Two-factor authentication is already on.");
        }

        var code = NormalizeCode(request.Code);
        var valid = await _userManager.VerifyTwoFactorTokenAsync(
            user, _userManager.Options.Tokens.AuthenticatorTokenProvider, code);
        if (!valid)
        {
            return BadRequest("That code isn't right. Check the time on your phone and try the newest code.");
        }

        await _userManager.SetTwoFactorEnabledAsync(user, true);
        var recoveryCodes = await _userManager.GenerateNewTwoFactorRecoveryCodesAsync(user, RecoveryCodeCount);

        _logger.LogInformation("Two-factor authentication enabled for user {UserId}", user.Id);
        return Ok(new TwoFactorRecoveryCodesResponse { RecoveryCodes = recoveryCodes!.ToList() });
    }

    [HttpPost("2fa/disable")]
    [Authorize]
    [EnableRateLimiting("auth")]
    public async Task<IActionResult> DisableTwoFactor(DisableTwoFactorRequest request)
    {
        var user = await _userManager.FindByIdAsync(User.GetUserId());
        if (user is null || user.IsDeleted)
        {
            return NotFound();
        }

        var passwordProblem = await CheckPasswordAsync(user, request.Password, "2FA disable");
        if (passwordProblem is not null)
        {
            return passwordProblem;
        }

        await _userManager.SetTwoFactorEnabledAsync(user, false);
        await _userManager.ResetAuthenticatorKeyAsync(user);

        _logger.LogWarning("Two-factor authentication disabled for user {UserId}", user.Id);
        return NoContent();
    }

    /// <summary>
    /// Deletes the signed-in user's account. Required by both app stores for any app that
    /// lets people create one.
    ///
    /// See AccountDeletionService for what "delete" means here and why: the person is erased,
    /// work other people contributed to is kept under a tombstone identity, and projects
    /// nobody else touched are removed outright.
    /// </summary>
    [HttpDelete("me")]
    [Authorize]
    [EnableRateLimiting("auth")]
    public async Task<IActionResult> DeleteMe(DeleteAccountRequest request)
    {
        if (!string.Equals(request.Confirmation, DeleteConfirmationPhrase, StringComparison.Ordinal))
        {
            return BadRequest($"Type {DeleteConfirmationPhrase} to confirm.");
        }

        var user = await _userManager.FindByIdAsync(User.GetUserId());
        if (user is null || user.IsDeleted)
        {
            return NotFound();
        }

        var passwordProblem = await CheckPasswordAsync(user, request.Password, "Account deletion");
        if (passwordProblem is not null)
        {
            return passwordProblem;
        }

        var removedProjects = await _deletion.DeleteAccountAsync(user.Id);

        Response.Cookies.Delete(CookieNames.AccessToken, new CookieOptions { Path = "/" });

        return Ok(new
        {
            message = "Your account has been deleted.",
            projectsRemoved = removedProjects,
        });
    }

    /// <summary>Re-asks for the password before a sensitive change, with the same lockout as
    /// login: otherwise a stolen session could guess the password here without limit.
    /// Returns null when the password is right.</summary>
    private async Task<IActionResult?> CheckPasswordAsync(ApplicationUser user, string password, string action)
    {
        var check = await _signInManager.CheckPasswordSignInAsync(user, password, lockoutOnFailure: true);
        if (check.IsLockedOut)
        {
            _logger.LogWarning("{Action} blocked for user {UserId}: account is locked out.", action, user.Id);
            return Unauthorized("Too many failed attempts. Try again later.");
        }
        if (!check.Succeeded)
        {
            _logger.LogWarning("{Action} rejected for user {UserId}: wrong password.", action, user.Id);
            return Unauthorized("That password is not correct.");
        }
        return null;
    }

    /// <summary>Authenticator apps show codes as "123 456"; people type them with the space.</summary>
    public static string NormalizeCode(string code) => code.Replace(" ", string.Empty).Replace("-", string.Empty);
}
