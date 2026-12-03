using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Security.Cryptography;
using System.Text.Json;
using daasrule.api.Controllers;
using daasrule.api.DTOs.Auth;
using daasrule.api.Models;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;

namespace daasrule.api.Tests;

/// <summary>Age gate, email confirmation, password change and two-factor sign-in, driven the
/// way the mobile app drives them: as a native client holding a bearer token.</summary>
[Collection("Integration")]
public class AccountSecurityTests : IClassFixture<CustomWebApplicationFactory>
{
    private readonly CustomWebApplicationFactory _factory;
    private readonly HttpClient _client;

    public AccountSecurityTests(CustomWebApplicationFactory factory)
    {
        _factory = factory;
        _client = factory.CreateClient(new WebApplicationFactoryClientOptions
        {
            BaseAddress = new Uri("https://localhost"),
            HandleCookies = false
        });
    }

    private static string NewEmail() => $"{Guid.NewGuid():N}@example.com";

    private async Task<HttpResponseMessage> SendAsync(HttpMethod method, string url, object? body = null, string? accessToken = null)
    {
        using var request = new HttpRequestMessage(method, url);
        request.Headers.Add(AuthController.ClientTypeHeader, AuthController.NativeClientType);
        if (body is not null)
        {
            request.Content = JsonContent.Create(body);
        }
        if (accessToken is not null)
        {
            request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", accessToken);
        }
        return await _client.SendAsync(request);
    }

    private async Task<AuthResponse> RegisterAsync(string email, string password = AuthTestHelpers.TestPassword)
    {
        var response = await SendAsync(HttpMethod.Post, "/api/auth/register", new
        {
            Email = email,
            Password = password,
            DisplayName = "Security Test",
            ConfirmsMinimumAge = true
        });
        response.EnsureSuccessStatusCode();
        return (await response.Content.ReadFromJsonAsync<AuthResponse>())!;
    }

    private Task<HttpResponseMessage> LoginAsync(string email, string password) =>
        SendAsync(HttpMethod.Post, "/api/auth/login", new { Email = email, Password = password });

    private Task<HttpResponseMessage> CreateProjectAsync(string accessToken) =>
        SendAsync(HttpMethod.Post, "/api/projects", new
        {
            Title = "Gated project",
            Description = "Needs a confirmed email.",
            Genre = "Electronic",
            ProjectType = 0,
            IsOpenForRemix = false
        }, accessToken);

    // --- Age -------------------------------------------------------------------------------

    [Fact]
    public async Task Register_WithoutConfirmingTheMinimumAge_IsRejected()
    {
        var response = await SendAsync(HttpMethod.Post, "/api/auth/register", new
        {
            Email = NewEmail(),
            Password = AuthTestHelpers.TestPassword,
            DisplayName = "Too Young",
            ConfirmsMinimumAge = false
        });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task Register_RecordsWhenTheAgeWasConfirmed()
    {
        var session = await RegisterAsync(NewEmail());

        using var scope = _factory.Services.CreateScope();
        var user = await scope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>().FindByIdAsync(session.UserId);
        Assert.NotNull(user!.AgeConfirmedAt);
    }

    // --- Password reset and change -----------------------------------------------------------

    /// <summary>Regression: Identity had no token providers registered, so asking for a reset
    /// link for an account that exists threw instead of sending the email.</summary>
    [Fact]
    public async Task ForgotPassword_ForAnExistingAccount_IsAccepted()
    {
        var email = NewEmail();
        await RegisterAsync(email);

        var response = await SendAsync(HttpMethod.Post, "/api/account/forgot-password", new { Email = email });

        Assert.Equal(HttpStatusCode.Accepted, response.StatusCode);
    }

    [Fact]
    public async Task ChangePassword_NeedsTheCurrentPassword()
    {
        var session = await RegisterAsync(NewEmail());

        var response = await SendAsync(HttpMethod.Post, "/api/auth/change-password", new
        {
            CurrentPassword = "NotMyPassword1!",
            NewPassword = "BrandNewPassword1!"
        }, session.AccessToken);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task ChangePassword_ReplacesThePasswordAndIssuesANewSession()
    {
        var email = NewEmail();
        var session = await RegisterAsync(email);

        var response = await SendAsync(HttpMethod.Post, "/api/auth/change-password", new
        {
            CurrentPassword = AuthTestHelpers.TestPassword,
            NewPassword = "BrandNewPassword1!"
        }, session.AccessToken);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var newSession = await response.Content.ReadFromJsonAsync<AuthResponse>();
        Assert.False(string.IsNullOrEmpty(newSession!.AccessToken));
        Assert.False(string.IsNullOrEmpty(newSession.RefreshToken));

        // The refresh token from before the change belonged to a session that has ended.
        var oldRefresh = await SendAsync(HttpMethod.Post, "/api/account/refresh", new { RefreshToken = session.RefreshToken });
        Assert.Equal(HttpStatusCode.Unauthorized, oldRefresh.StatusCode);

        Assert.Equal(HttpStatusCode.Unauthorized, (await LoginAsync(email, AuthTestHelpers.TestPassword)).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await LoginAsync(email, "BrandNewPassword1!")).StatusCode);
    }

    // --- Email confirmation ------------------------------------------------------------------

    [Fact]
    public async Task UnconfirmedAccount_CannotCreateUntilTheEmailIsConfirmed()
    {
        var session = await RegisterAsync(NewEmail());
        Assert.False(session.EmailConfirmed);

        var blocked = await CreateProjectAsync(session.AccessToken!);
        Assert.Equal(HttpStatusCode.Forbidden, blocked.StatusCode);
        using (var problem = JsonDocument.Parse(await blocked.Content.ReadAsStringAsync()))
        {
            Assert.Equal("email_not_confirmed", problem.RootElement.GetProperty("code").GetString());
        }

        string token;
        using (var scope = _factory.Services.CreateScope())
        {
            var users = scope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();
            token = await users.GenerateEmailConfirmationTokenAsync((await users.FindByIdAsync(session.UserId))!);
        }

        var confirm = await SendAsync(HttpMethod.Post, "/api/account/confirm-email", new { session.UserId, Token = token });
        Assert.Equal(HttpStatusCode.NoContent, confirm.StatusCode);

        Assert.Equal(HttpStatusCode.Created, (await CreateProjectAsync(session.AccessToken!)).StatusCode);

        var me = await (await SendAsync(HttpMethod.Get, "/api/auth/me", accessToken: session.AccessToken))
            .Content.ReadFromJsonAsync<AuthResponse>();
        Assert.True(me!.EmailConfirmed);
    }

    [Fact]
    public async Task ConfirmEmail_WithABadToken_IsRejected()
    {
        var session = await RegisterAsync(NewEmail());

        var response = await SendAsync(HttpMethod.Post, "/api/account/confirm-email", new { session.UserId, Token = "not-a-real-token" });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    // --- Two-factor --------------------------------------------------------------------------

    private async Task<(string Email, string SharedKey, IReadOnlyList<string> RecoveryCodes)> RegisterWithTwoFactorAsync()
    {
        var email = NewEmail();
        var session = await RegisterAsync(email);

        var setup = await (await SendAsync(HttpMethod.Post, "/api/account/2fa/setup", accessToken: session.AccessToken))
            .Content.ReadFromJsonAsync<TwoFactorSetupResponse>();
        Assert.StartsWith("otpauth://totp/", setup!.AuthenticatorUri);

        var wrong = await SendAsync(HttpMethod.Post, "/api/account/2fa/enable", new { Code = "000000" }, session.AccessToken);
        Assert.Equal(HttpStatusCode.BadRequest, wrong.StatusCode);

        var enable = await SendAsync(HttpMethod.Post, "/api/account/2fa/enable",
            new { Code = Totp.Compute(setup.SharedKey) }, session.AccessToken);
        Assert.Equal(HttpStatusCode.OK, enable.StatusCode);
        var codes = await enable.Content.ReadFromJsonAsync<TwoFactorRecoveryCodesResponse>();
        Assert.Equal(10, codes!.RecoveryCodes.Count);

        return (email, setup.SharedKey, codes.RecoveryCodes);
    }

    private async Task<string> PasswordStepAsync(string email)
    {
        var response = await LoginAsync(email, AuthTestHelpers.TestPassword);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var challenge = await response.Content.ReadFromJsonAsync<AuthResponse>();

        // The password alone must not be enough for a session.
        Assert.True(challenge!.RequiresTwoFactor);
        Assert.Null(challenge.AccessToken);
        Assert.Null(challenge.RefreshToken);
        return challenge.TwoFactorToken!;
    }

    [Fact]
    public async Task TwoFactor_LoginNeedsTheAuthenticatorCode()
    {
        var (email, sharedKey, _) = await RegisterWithTwoFactorAsync();
        var step = await PasswordStepAsync(email);

        var wrong = await SendAsync(HttpMethod.Post, "/api/auth/login/2fa", new { TwoFactorToken = step, Code = "000000" });
        Assert.Equal(HttpStatusCode.Unauthorized, wrong.StatusCode);

        var right = await SendAsync(HttpMethod.Post, "/api/auth/login/2fa", new { TwoFactorToken = step, Code = Totp.Compute(sharedKey) });
        Assert.Equal(HttpStatusCode.OK, right.StatusCode);
        var session = await right.Content.ReadFromJsonAsync<AuthResponse>();
        Assert.False(string.IsNullOrEmpty(session!.AccessToken));
        Assert.True(session.TwoFactorEnabled);
    }

    [Fact]
    public async Task TwoFactor_ATamperedStepTokenIsRejected()
    {
        var (_, sharedKey, _) = await RegisterWithTwoFactorAsync();

        var response = await SendAsync(HttpMethod.Post, "/api/auth/login/2fa",
            new { TwoFactorToken = "forged", Code = Totp.Compute(sharedKey) });

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task TwoFactor_ARecoveryCodeWorksOnlyOnce()
    {
        var (email, _, recoveryCodes) = await RegisterWithTwoFactorAsync();

        var first = await SendAsync(HttpMethod.Post, "/api/auth/login/2fa",
            new { TwoFactorToken = await PasswordStepAsync(email), RecoveryCode = recoveryCodes[0] });
        Assert.Equal(HttpStatusCode.OK, first.StatusCode);

        var again = await SendAsync(HttpMethod.Post, "/api/auth/login/2fa",
            new { TwoFactorToken = await PasswordStepAsync(email), RecoveryCode = recoveryCodes[0] });
        Assert.Equal(HttpStatusCode.Unauthorized, again.StatusCode);
    }

    [Fact]
    public async Task TwoFactor_TurningItOffNeedsThePassword()
    {
        var (email, sharedKey, _) = await RegisterWithTwoFactorAsync();
        var session = await (await SendAsync(HttpMethod.Post, "/api/auth/login/2fa",
                new { TwoFactorToken = await PasswordStepAsync(email), Code = Totp.Compute(sharedKey) }))
            .Content.ReadFromJsonAsync<AuthResponse>();

        var wrong = await SendAsync(HttpMethod.Post, "/api/account/2fa/disable", new { Password = "WrongPassword1!" }, session!.AccessToken);
        Assert.NotEqual(HttpStatusCode.NoContent, wrong.StatusCode);

        var right = await SendAsync(HttpMethod.Post, "/api/account/2fa/disable", new { Password = AuthTestHelpers.TestPassword }, session.AccessToken);
        Assert.Equal(HttpStatusCode.NoContent, right.StatusCode);

        var login = await (await LoginAsync(email, AuthTestHelpers.TestPassword)).Content.ReadFromJsonAsync<AuthResponse>();
        Assert.False(login!.RequiresTwoFactor);
        Assert.False(string.IsNullOrEmpty(login.AccessToken));
    }

    /// <summary>RFC 6238 TOTP, the same algorithm an authenticator app runs: HMAC-SHA1 over
    /// the 30-second step counter, dynamically truncated to six digits.</summary>
    private static class Totp
    {
        public static string Compute(string base32Key)
        {
            var key = Base32Decode(base32Key);
            var counter = DateTimeOffset.UtcNow.ToUnixTimeSeconds() / 30;
            var counterBytes = BitConverter.GetBytes(counter);
            if (BitConverter.IsLittleEndian)
            {
                Array.Reverse(counterBytes);
            }

            var hash = HMACSHA1.HashData(key, counterBytes);
            var offset = hash[^1] & 0x0F;
            var binary = ((hash[offset] & 0x7F) << 24)
                         | (hash[offset + 1] << 16)
                         | (hash[offset + 2] << 8)
                         | hash[offset + 3];
            return (binary % 1_000_000).ToString("D6");
        }

        private static byte[] Base32Decode(string input)
        {
            const string alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
            var clean = input.Replace(" ", string.Empty).TrimEnd('=').ToUpperInvariant();
            var output = new List<byte>(clean.Length * 5 / 8);
            int buffer = 0, bits = 0;
            foreach (var c in clean)
            {
                buffer = (buffer << 5) | alphabet.IndexOf(c);
                bits += 5;
                if (bits >= 8)
                {
                    bits -= 8;
                    output.Add((byte)(buffer >> bits));
                    buffer &= (1 << bits) - 1;
                }
            }
            return output.ToArray();
        }
    }
}
