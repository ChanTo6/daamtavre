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
    private readonly UserManager<ApplicationUser> _userManager;
    private readonly SignInManager<ApplicationUser> _signInManager;
    private readonly ITokenService _tokenService;
    private readonly JwtSettings _jwtSettings;
    private readonly CookieSettings _cookieSettings;
    private readonly IWebHostEnvironment _env;
    private readonly ILogger<AuthController> _logger;

    public AuthController(
        UserManager<ApplicationUser> userManager,
        SignInManager<ApplicationUser> signInManager,
        ITokenService tokenService,
        IOptions<JwtSettings> jwtSettings,
        IOptions<CookieSettings> cookieSettings,
        IWebHostEnvironment env,
        ILogger<AuthController> logger)
    {
        _userManager = userManager;
        _signInManager = signInManager;
        _tokenService = tokenService;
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
            _logger.LogInformation("Registration failed for {Email}: {Errors}",
                request.Email, string.Join("; ", result.Errors.Select(e => e.Description)));
            return BadRequest(result.Errors.Select(e => e.Description));
        }

        _logger.LogInformation("User {UserId} registered", user.Id);
        SetAuthCookie(_tokenService.CreateToken(user));
        return Ok(new AuthResponse
        {
            UserId = user.Id,
            Email = user.Email!,
            DisplayName = user.DisplayName
        });
    }

    [HttpPost("login")]
    [IgnoreAntiforgeryToken]
    [EnableRateLimiting("auth")]
    public async Task<ActionResult<AuthResponse>> Login(LoginRequest request)
    {
        var user = await _userManager.FindByEmailAsync(request.Email);
        if (user is null)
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
        SetAuthCookie(_tokenService.CreateToken(user));
        return Ok(new AuthResponse
        {
            UserId = user.Id,
            Email = user.Email!,
            DisplayName = user.DisplayName
        });
    }

    [HttpPost("logout")]
    [Authorize]
    public IActionResult Logout()
    {
        _logger.LogInformation("User {UserId} logged out", User.FindFirstValue(ClaimTypes.NameIdentifier));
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
