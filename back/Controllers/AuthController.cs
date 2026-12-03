using System.Security.Claims;
using System.Security.Cryptography;
using daasrule.api.Configuration;
using daasrule.api.Constants;
using daasrule.api.DTOs.Auth;
using daasrule.api.Extensions;
using daasrule.api.Models;
using daasrule.api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.Extensions.Options;

namespace daasrule.api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class AuthController : ControllerBase
{
    public const string ClientTypeHeader = "X-Client-Type";
    public const string NativeClientType = "native";

    /// <summary>How long the user has to enter their 2FA code after the password step.</summary>
    private static readonly TimeSpan TwoFactorStepLifetime = TimeSpan.FromMinutes(5);

    private readonly UserManager<ApplicationUser> _userManager;
    private readonly SignInManager<ApplicationUser> _signInManager;
    private readonly ITokenService _tokenService;
    private readonly IRefreshTokenService _refreshTokens;
    private readonly ITokenRevocationService _revocations;
    private readonly AccountEmailService _accountEmails;
    private readonly ITimeLimitedDataProtector _twoFactorStep;
    private readonly JwtSettings _jwtSettings;
    private readonly CookieSettings _cookieSettings;
    private readonly IWebHostEnvironment _env;
    private readonly ILogger<AuthController> _logger;

    public AuthController(
        UserManager<ApplicationUser> userManager,
        SignInManager<ApplicationUser> signInManager,
        ITokenService tokenService,
        IRefreshTokenService refreshTokens,
        ITokenRevocationService revocations,
        AccountEmailService accountEmails,
        IDataProtectionProvider dataProtection,
        IOptions<JwtSettings> jwtSettings,
        IOptions<CookieSettings> cookieSettings,
        IWebHostEnvironment env,
        ILogger<AuthController> logger)
    {
        _userManager = userManager;
        _signInManager = signInManager;
        _tokenService = tokenService;
        _refreshTokens = refreshTokens;
        _revocations = revocations;
        _accountEmails = accountEmails;
        _twoFactorStep = dataProtection.CreateProtector("daasrule.login.two-factor-step").ToTimeLimitedDataProtector();
        _jwtSettings = jwtSettings.Value;
        _cookieSettings = cookieSettings.Value;
        _env = env;
        _logger = logger;
    }

    [HttpPost("register")]
    [IgnoreAntiforgeryToken]
    [EnableRateLimiting("auth")]
    public async Task<ActionResult<AuthResponse>> Register(RegisterRequest request)
    {
        var user = new ApplicationUser
        {
            UserName = request.Email,
            Email = request.Email,
            DisplayName = request.DisplayName,
            AgeConfirmedAt = DateTime.UtcNow,
        };

        var result = await _userManager.CreateAsync(user, request.Password);
        if (!result.Succeeded)
        {
            // Error codes only: Identity's descriptions (e.g. DuplicateEmail) repeat the address.
            _logger.LogInformation("Registration failed from {RemoteIp}: {ErrorCodes}",
                HttpContext.Connection.RemoteIpAddress, string.Join(", ", result.Errors.Select(e => e.Code)));

            // Identity's DuplicateEmail/DuplicateUserName errors say outright that an address
            // is already registered, which lets anyone test a list of addresses against the
            // site. Password-quality errors are safe to return - they describe what the caller
            // sent, not who else exists - so only the duplicate ones are generalized.
            var duplicated = result.Errors.Any(e =>
                e.Code is "DuplicateEmail" or "DuplicateUserName");

            if (duplicated)
            {
                return BadRequest(new[]
                {
                    "That email can't be used. If you already have an account, sign in or reset your password."
                });
            }

            return BadRequest(result.Errors.Select(e => e.Description));
        }

        _logger.LogInformation("User {UserId} registered", user.Id);

        try
        {
            await _accountEmails.SendEmailConfirmationAsync(user);
        }
        catch (Exception ex)
        {
            // The account exists either way; the app offers "resend" if this didn't arrive.
            _logger.LogError(ex, "Could not send the confirmation email for user {UserId}", user.Id);
        }

        return Ok(await IssueSessionAsync(user));
    }

    [HttpPost("login")]
    [IgnoreAntiforgeryToken]
    [EnableRateLimiting("auth")]
    public async Task<ActionResult<AuthResponse>> Login(LoginRequest request)
    {
        var user = await _userManager.FindByEmailAsync(request.Email);
        if (user is null || user.IsDeleted)
        {
            // Logged without the email to avoid building a log-based account enumeration
            // oracle, while still recording that a login attempt against an unknown
            // address occurred.
            _logger.LogInformation("Login attempt for unknown email from {RemoteIp}", HttpContext.Connection.RemoteIpAddress);
            return Unauthorized("Invalid email or password.");
        }

        var result = await _signInManager.CheckPasswordSignInAsync(user, request.Password, lockoutOnFailure: true);
        if (result.IsLockedOut)
        {
            _logger.LogWarning("User {UserId} is locked out after repeated failed login attempts", user.Id);
            return Unauthorized("Too many failed attempts. Try again later.");
        }
        if (!result.Succeeded)
        {
            _logger.LogInformation("Failed login attempt for user {UserId}", user.Id);
            return Unauthorized("Invalid email or password.");
        }

        if (user.TwoFactorEnabled)
        {
            // The password was right, but no session yet. The step token ties the second step
            // to this user and security stamp (so a password change voids it) and expires.
            _logger.LogInformation("User {UserId} passed the password step; 2FA code required", user.Id);
            return Ok(new AuthResponse
            {
                RequiresTwoFactor = true,
                TwoFactorToken = _twoFactorStep.Protect($"{user.Id}|{user.SecurityStamp}", TwoFactorStepLifetime),
            });
        }

        _logger.LogInformation("User {UserId} logged in", user.Id);
        return Ok(await IssueSessionAsync(user));
    }

    [HttpPost("login/2fa")]
    [IgnoreAntiforgeryToken]
    [EnableRateLimiting("auth")]
    public async Task<ActionResult<AuthResponse>> LoginTwoFactor(TwoFactorLoginRequest request)
    {
        string payload;
        try
        {
            payload = _twoFactorStep.Unprotect(request.TwoFactorToken);
        }
        catch (CryptographicException)
        {
            return Unauthorized("That sign-in attempt has expired. Enter your password again.");
        }

        var parts = payload.Split('|', 2);
        var user = await _userManager.FindByIdAsync(parts[0]);
        if (user is null || user.IsDeleted || !user.TwoFactorEnabled || parts.Length < 2 || parts[1] != user.SecurityStamp)
        {
            return Unauthorized("That sign-in attempt has expired. Enter your password again.");
        }

        if (await _userManager.IsLockedOutAsync(user))
        {
            return Unauthorized("Too many failed attempts. Try again later.");
        }

        bool valid;
        if (!string.IsNullOrWhiteSpace(request.RecoveryCode))
        {
            var code = request.RecoveryCode.Replace(" ", string.Empty).ToUpperInvariant();
            valid = (await _userManager.RedeemTwoFactorRecoveryCodeAsync(user, code)).Succeeded;
            if (valid)
            {
                _logger.LogWarning("User {UserId} signed in with a 2FA recovery code", user.Id);
            }
        }
        else if (!string.IsNullOrWhiteSpace(request.Code))
        {
            valid = await _userManager.VerifyTwoFactorTokenAsync(
                user, _userManager.Options.Tokens.AuthenticatorTokenProvider, AccountController.NormalizeCode(request.Code));
        }
        else
        {
            return BadRequest("Enter the code from your authenticator app or a recovery code.");
        }

        if (!valid)
        {
            // Counts towards the same lockout as wrong passwords, so codes can't be guessed.
            await _userManager.AccessFailedAsync(user);
            _logger.LogWarning("Wrong 2FA code for user {UserId}", user.Id);
            return Unauthorized("That code isn't right.");
        }

        await _userManager.ResetAccessFailedCountAsync(user);
        _logger.LogInformation("User {UserId} logged in with 2FA", user.Id);
        return Ok(await IssueSessionAsync(user));
    }

    /// <summary>Ends the session. Native clients should send the refresh token they hold:
    /// clearing it locally isn't enough, because a copy captured elsewhere would otherwise
    /// stay usable for the full refresh lifetime after the user thought they'd signed out.</summary>
    [HttpPost("logout")]
    [Authorize]
    public async Task<IActionResult> Logout([FromBody] LogoutRequest? request = null)
    {
        _logger.LogInformation("User {UserId} logged out", User.FindFirstValue(ClaimTypes.NameIdentifier));

        if (!string.IsNullOrWhiteSpace(request?.RefreshToken))
        {
            await _refreshTokens.RevokeAsync(request.RefreshToken);
        }

        Response.Cookies.Delete(CookieNames.AccessToken, new CookieOptions
        {
            Path = "/",
            Domain = string.IsNullOrWhiteSpace(_cookieSettings.Domain) ? null : _cookieSettings.Domain
        });
        return NoContent();
    }

    /// <summary>Changes the password of the signed-in user. Every other session ends, as it
    /// would after a reset (the change may be how someone locks an intruder out); this device
    /// gets a fresh session so the user stays signed in here.</summary>
    [HttpPost("change-password")]
    [Authorize]
    [EnableRateLimiting("auth")]
    public async Task<ActionResult<AuthResponse>> ChangePassword(ChangePasswordRequest request)
    {
        var user = await _userManager.FindByIdAsync(User.GetUserId());
        if (user is null || user.IsDeleted)
        {
            return NotFound();
        }

        // Same lockout as login, so a stolen session can't be used to guess the password.
        var check = await _signInManager.CheckPasswordSignInAsync(user, request.CurrentPassword, lockoutOnFailure: true);
        if (check.IsLockedOut)
        {
            _logger.LogWarning("Password change blocked for user {UserId}: account is locked out.", user.Id);
            return Unauthorized("Too many failed attempts. Try again later.");
        }
        if (!check.Succeeded)
        {
            _logger.LogWarning("Password change rejected for user {UserId}: wrong current password.", user.Id);
            return BadRequest("Your current password is not correct.");
        }

        var result = await _userManager.ChangePasswordAsync(user, request.CurrentPassword, request.NewPassword);
        if (!result.Succeeded)
        {
            return BadRequest(result.Errors.Select(e => e.Description));
        }

        _revocations.RevokeTokensIssuedBefore(user.Id);
        await _refreshTokens.RevokeAllForUserAsync(user.Id);

        _logger.LogInformation("Password changed for user {UserId}; other sessions revoked", user.Id);
        return Ok(await IssueSessionAsync(user));
    }

    /// <summary>Read from the database, not the token, so confirming the email or turning on
    /// 2FA shows up straight away.</summary>
    [HttpGet("me")]
    [Authorize]
    public async Task<ActionResult<AuthResponse>> Me()
    {
        var user = await _userManager.FindByIdAsync(User.GetUserId());
        if (user is null || user.IsDeleted)
        {
            return Unauthorized();
        }

        return Ok(await DescribeAsync(user));
    }

    /// <summary>Native clients (the Expo app on iOS/Android) have no cookie jar and no CSRF
    /// exposure, so they identify themselves with this header and get the JWT in the response
    /// body to send back as an Authorization: Bearer header. Browsers keep the existing
    /// HttpOnly-cookie flow - handing the token to page scripts there would make it stealable
    /// by an XSS payload, which is exactly what the cookie design avoids.</summary>
    private bool IsNativeClient =>
        string.Equals(Request.Headers[ClientTypeHeader], NativeClientType, StringComparison.OrdinalIgnoreCase);

    private async Task<AuthResponse> DescribeAsync(ApplicationUser user) => new()
    {
        UserId = user.Id,
        Email = user.Email!,
        DisplayName = user.DisplayName,
        EmailConfirmed = user.EmailConfirmed,
        TwoFactorEnabled = user.TwoFactorEnabled,
        IsModerator = await _userManager.IsInRoleAsync(user, AppRoles.Admin),
    };

    private async Task<AuthResponse> IssueSessionAsync(ApplicationUser user)
    {
        var roles = await _userManager.GetRolesAsync(user);
        var token = _tokenService.CreateToken(user, roles);
        var response = await DescribeAsync(user);

        if (!IsNativeClient)
        {
            SetAuthCookie(token);
            return response;
        }

        // Only native clients get a refresh token. A browser doesn't need one - the server
        // controls its cookie - and handing one to page scripts would create a long-lived
        // credential an XSS payload could walk off with, which is exactly what the
        // HttpOnly-cookie design avoids.
        response.AccessToken = token;
        response.RefreshToken = await _refreshTokens.IssueAsync(user);
        return response;
    }

    private void SetAuthCookie(string token)
    {
        Response.Cookies.Append(CookieNames.AccessToken, token, new CookieOptions
        {
            HttpOnly = true,
            Secure = !_env.IsDevelopment(),
            SameSite = SameSiteMode.Strict,
            Expires = DateTimeOffset.UtcNow.AddMinutes(_jwtSettings.ExpiryMinutes),
            Path = "/",
            Domain = string.IsNullOrWhiteSpace(_cookieSettings.Domain) ? null : _cookieSettings.Domain
        });
    }
}
