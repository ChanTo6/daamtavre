using System.Security.Claims;
using daamtavre.api.Configuration;
using daamtavre.api.Constants;
using daamtavre.api.DTOs.Auth;
using daamtavre.api.Models;
using daamtavre.api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.Extensions.Options;

namespace daamtavre.api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class AuthController : ControllerBase
{
    public const string ClientTypeHeader = "X-Client-Type";
    public const string NativeClientType = "native";

    private readonly UserManager<ApplicationUser> _userManager;
    private readonly SignInManager<ApplicationUser> _signInManager;
    private readonly ITokenService _tokenService;
    private readonly IRefreshTokenService _refreshTokens;
    private readonly JwtSettings _jwtSettings;
    private readonly CookieSettings _cookieSettings;
    private readonly IWebHostEnvironment _env;
    private readonly ILogger<AuthController> _logger;

    public AuthController(
        UserManager<ApplicationUser> userManager,
        SignInManager<ApplicationUser> signInManager,
        ITokenService tokenService,
        IRefreshTokenService refreshTokens,
        IOptions<JwtSettings> jwtSettings,
        IOptions<CookieSettings> cookieSettings,
        IWebHostEnvironment env,
        ILogger<AuthController> logger)
    {
        _userManager = userManager;
        _signInManager = signInManager;
        _tokenService = tokenService;
        _refreshTokens = refreshTokens;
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
            DisplayName = request.DisplayName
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

        _logger.LogInformation("User {UserId} logged in", user.Id);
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

    [HttpGet("me")]
    [Authorize]
    public ActionResult<AuthResponse> Me()
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
        var email = User.FindFirstValue(ClaimTypes.Email);
        var displayName = User.FindFirstValue("displayName");

        if (userId is null || email is null || displayName is null)
        {
            return Unauthorized();
        }

        return Ok(new AuthResponse
        {
            UserId = userId,
            Email = email,
            DisplayName = displayName
        });
    }

    /// <summary>Native clients (the Expo app on iOS/Android) have no cookie jar and no CSRF
    /// exposure, so they identify themselves with this header and get the JWT in the response
    /// body to send back as an Authorization: Bearer header. Browsers keep the existing
    /// HttpOnly-cookie flow - handing the token to page scripts there would make it stealable
    /// by an XSS payload, which is exactly what the cookie design avoids.</summary>
    private bool IsNativeClient =>
        string.Equals(Request.Headers[ClientTypeHeader], NativeClientType, StringComparison.OrdinalIgnoreCase);

    private async Task<AuthResponse> IssueSessionAsync(ApplicationUser user)
    {
        var roles = await _userManager.GetRolesAsync(user);
        var token = _tokenService.CreateToken(user, roles);

        if (!IsNativeClient)
        {
            SetAuthCookie(token);

            return new AuthResponse
            {
                UserId = user.Id,
                Email = user.Email!,
                DisplayName = user.DisplayName
            };
        }

        // Only native clients get a refresh token. A browser doesn't need one - the server
        // controls its cookie - and handing one to page scripts would create a long-lived
        // credential an XSS payload could walk off with, which is exactly what the
        // HttpOnly-cookie design avoids.
        return new AuthResponse
        {
            UserId = user.Id,
            Email = user.Email!,
            DisplayName = user.DisplayName,
            AccessToken = token,
            RefreshToken = await _refreshTokens.IssueAsync(user)
        };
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
