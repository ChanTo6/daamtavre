using daamtavre.api.Constants;
using daamtavre.api.DTOs.Auth;
using daamtavre.api.Extensions;
using daamtavre.api.Models;
using daamtavre.api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace daamtavre.api.Controllers;

/// <summary>Account lifecycle that sits outside login/logout: refresh, password reset and
/// deletion. Split from AuthController, which was already carrying enough.</summary>
[ApiController]
[Route("api/account")]
public class AccountController : ControllerBase
{
    /// <summary>The app asks the user to type this before deleting. Deliberately not
    /// localized on the server - the client sends back exactly what it asked for.</summary>
    public const string DeleteConfirmationPhrase = "DELETE";

    private readonly UserManager<ApplicationUser> _userManager;
    private readonly SignInManager<ApplicationUser> _signInManager;
    private readonly IRefreshTokenService _refreshTokens;
    private readonly IAccountDeletionService _deletion;
    private readonly IEmailSender _emailSender;
    private readonly ITokenRevocationService _revocations;
    private readonly IConfiguration _configuration;
    private readonly ILogger<AccountController> _logger;

    public AccountController(
        UserManager<ApplicationUser> userManager,
        SignInManager<ApplicationUser> signInManager,
        IRefreshTokenService refreshTokens,
        IAccountDeletionService deletion,
        IEmailSender emailSender,
        ITokenRevocationService revocations,
        IConfiguration configuration,
        ILogger<AccountController> logger)
    {
        _userManager = userManager;
        _signInManager = signInManager;
        _refreshTokens = refreshTokens;
        _deletion = deletion;
        _emailSender = emailSender;
        _revocations = revocations;
        _configuration = configuration;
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
            var token = await _userManager.GeneratePasswordResetTokenAsync(user);
            var resetUrl = BuildResetUrl(request.Email, token);

            await _emailSender.SendAsync(
                request.Email,
                "Reset your daamtavre password",
                $"""
                 Someone asked to reset the password for this daamtavre account.

                 Open this link to choose a new one:
                 {resetUrl}

                 The link expires shortly. If this wasn't you, nothing has changed and you
                 can ignore this message.
                 """);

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
            var errors = result.Errors.Select(e => e.Description).ToList();
            _logger.LogInformation("Password reset failed for user {UserId}: {Errors}",
                user.Id, string.Join("; ", errors));
            return BadRequest(errors);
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

        // Same lockout as login: otherwise a stolen session could guess the password here
        // without limit, then use it to take the account over.
        var passwordCheck = await _signInManager.CheckPasswordSignInAsync(user, request.Password, lockoutOnFailure: true);
        if (passwordCheck.IsLockedOut)
        {
            _logger.LogWarning("Account deletion blocked for user {UserId}: account is locked out.", user.Id);
            return Unauthorized("Too many failed attempts. Try again later.");
        }
        if (!passwordCheck.Succeeded)
        {
            _logger.LogWarning("Account deletion rejected for user {UserId}: wrong password.", user.Id);
            return Unauthorized("That password is not correct.");
        }

        var removedProjects = await _deletion.DeleteAccountAsync(user.Id);

        Response.Cookies.Delete(CookieNames.AccessToken, new CookieOptions { Path = "/" });

        return Ok(new
        {
            message = "Your account has been deleted.",
            projectsRemoved = removedProjects,
        });
    }

    /// <summary>
    /// Builds the emailed reset link.
    ///
    /// This must be an https:// URL, never a custom scheme like daamtavre://. Custom schemes
    /// are not exclusive on Android: any installed app may register the same one, and the
    /// system will happily offer it the link - so a malicious app could harvest password
    /// reset tokens straight out of a user's inbox. An https link can only be claimed by an
    /// app that proves it owns the domain (Android App Links / iOS Universal Links), and
    /// falls back to the browser rather than to an attacker if it can't be.
    /// </summary>
    private string BuildResetUrl(string email, string token)
    {
        var template = _configuration["PasswordReset:UrlTemplate"];

        if (string.IsNullOrWhiteSpace(template))
        {
            return $"(no PasswordReset:UrlTemplate configured) token={token}";
        }

        if (!template.StartsWith("https://", StringComparison.OrdinalIgnoreCase))
        {
            // Refusing to send is the safe failure: a reset email nobody receives is a
            // support ticket, whereas one delivered over a hijackable scheme is a breach.
            _logger.LogError(
                "PasswordReset:UrlTemplate must be an https:// URL - custom schemes can be claimed " +
                "by any app on Android. No reset link was sent.");

            throw new InvalidOperationException(
                "PasswordReset:UrlTemplate must be an https:// URL.");
        }

        return template
            .Replace("{token}", Uri.EscapeDataString(token))
            .Replace("{email}", Uri.EscapeDataString(email));
    }
}
