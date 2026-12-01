using System.Net.Http.Json;

namespace daamtavre.api.Tests;

/// <summary>Shared helper for integration tests that need an authenticated session: registers a
/// fresh user and returns the cookies the server set so callers can replay them on subsequent
/// requests (the auth cookie, the antiforgery session cookie, and the readable XSRF token a real
/// client would echo back in the X-XSRF-TOKEN header).</summary>
public static class AuthTestHelpers
{
    public static async Task<(string AccessTokenCookie, string AntiforgeryCookie, string XsrfToken)> RegisterAndGetCookiesAsync(HttpClient client)
    {
        var response = await client.PostAsJsonAsync("/api/auth/register", new
        {
            Email = $"{Guid.NewGuid()}@example.com",
            Password = "Password123!",
            DisplayName = "Test User"
        });
        response.EnsureSuccessStatusCode();

        var setCookies = response.Headers.GetValues("Set-Cookie").ToList();

        var accessTokenCookie = setCookies.First(c => c.StartsWith("access_token=")).Split(';')[0];
        var antiforgeryCookie = setCookies.First(c => c.StartsWith("__daamtavre-af=")).Split(';')[0];
        var xsrfToken = Uri.UnescapeDataString(setCookies.First(c => c.StartsWith("XSRF-TOKEN=")).Split(';')[0].Split('=', 2)[1]);

        return (accessTokenCookie, antiforgeryCookie, xsrfToken);
    }
}
