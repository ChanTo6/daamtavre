using System.IdentityModel.Tokens.Jwt;
using System.Net.Http.Json;
using daasrule.api.Models;
using Microsoft.AspNetCore.Identity;
using Microsoft.Extensions.DependencyInjection;

namespace daasrule.api.Tests;

/// <summary>Shared helper for integration tests that need an authenticated session: registers a
/// fresh user and returns the cookies the server set so callers can replay them on subsequent
/// requests (the auth cookie, the antiforgery session cookie, and the readable XSRF token a real
/// client would echo back in the X-XSRF-TOKEN header).</summary>
public static class AuthTestHelpers
{
    public const string TestPassword = "Password123!";

    /// <param name="confirmEmailWith">Pass the factory to mark the new account's email as
    /// confirmed, which creating, uploading, commenting and rating all require.</param>
    public static async Task<(string AccessTokenCookie, string AntiforgeryCookie, string XsrfToken)> RegisterAndGetCookiesAsync(
        HttpClient client,
        CustomWebApplicationFactory? confirmEmailWith = null)
    {
        var response = await client.PostAsJsonAsync("/api/auth/register", new
        {
            Email = $"{Guid.NewGuid()}@example.com",
            Password = TestPassword,
            DisplayName = "Test User",
            ConfirmsMinimumAge = true
        });
        response.EnsureSuccessStatusCode();

        var setCookies = response.Headers.GetValues("Set-Cookie").ToList();

        var accessTokenCookie = setCookies.First(c => c.StartsWith("access_token=")).Split(';')[0];
        var antiforgeryCookie = setCookies.First(c => c.StartsWith("__daasrule-af=")).Split(';')[0];
        var xsrfToken = Uri.UnescapeDataString(setCookies.First(c => c.StartsWith("XSRF-TOKEN=")).Split(';')[0].Split('=', 2)[1]);

        if (confirmEmailWith is not null)
        {
            var jwt = Uri.UnescapeDataString(accessTokenCookie.Split('=', 2)[1]);
            await ConfirmEmailAsync(confirmEmailWith, new JwtSecurityTokenHandler().ReadJwtToken(jwt).Subject);
        }

        return (accessTokenCookie, antiforgeryCookie, xsrfToken);
    }

    public static async Task ConfirmEmailAsync(CustomWebApplicationFactory factory, string userId)
    {
        using var scope = factory.Services.CreateScope();
        var users = scope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();
        var user = await users.FindByIdAsync(userId) ?? throw new InvalidOperationException("No such user.");
        user.EmailConfirmed = true;
        await users.UpdateAsync(user);
    }
}
