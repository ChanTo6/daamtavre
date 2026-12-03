using System.Net;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Mvc.Testing;

namespace daasrule.api.Tests;

/// <summary>Covers the manual antiforgery-bypass-detection middleware in Program.cs, which
/// calls IAntiforgery.ValidateRequestAsync directly (outside MVC's filter pipeline) for every
/// POST/PUT/DELETE/PATCH that isn't [IgnoreAntiforgeryToken] - a regression there (e.g. the
/// requiresValidation check silently always being true/false) would either lock out every
/// mutating request or disable CSRF protection entirely without any test catching it.</summary>
[Collection("Integration")]
public class AntiforgeryIntegrationTests : IClassFixture<CustomWebApplicationFactory>
{
    private readonly CustomWebApplicationFactory _factory;
    private readonly HttpClient _client;

    public AntiforgeryIntegrationTests(CustomWebApplicationFactory factory)
    {
        _factory = factory;
        // SecurePolicy.Always outside Development (Program.cs) requires requests to look like
        // HTTPS, same reasoning as AuthControllerIntegrationTests.
        _client = factory.CreateClient(new WebApplicationFactoryClientOptions
        {
            BaseAddress = new Uri("https://localhost"),
            HandleCookies = false
        });
    }

    private static object NewProjectRequest() => new
    {
        Title = "My Antiforgery Test Project",
        Description = "Created by an integration test.",
        Genre = "Electronic",
        ProjectType = 0,
        IsOpenForRemix = false
    };

    [Fact]
    public async Task CreateProject_MissingAntiforgeryHeaderAndCookie_ReturnsForbidden()
    {
        var (accessTokenCookie, _, _) = await AuthTestHelpers.RegisterAndGetCookiesAsync(_client);

        using var request = new HttpRequestMessage(HttpMethod.Post, "/api/projects")
        {
            Content = JsonContent.Create(NewProjectRequest())
        };
        // Authenticated, but deliberately omits both the antiforgery cookie and the
        // X-XSRF-TOKEN header - this is what a forged cross-site request would look like.
        request.Headers.Add("Cookie", accessTokenCookie);

        var response = await _client.SendAsync(request);

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }

    [Fact]
    public async Task CreateProject_WithValidAntiforgeryCookieAndHeader_ReturnsCreated()
    {
        // Confirmed, because creating a project needs a confirmed email address.
        var (accessTokenCookie, antiforgeryCookie, xsrfToken) = await AuthTestHelpers.RegisterAndGetCookiesAsync(_client, _factory);

        using var request = new HttpRequestMessage(HttpMethod.Post, "/api/projects")
        {
            Content = JsonContent.Create(NewProjectRequest())
        };
        request.Headers.Add("Cookie", $"{accessTokenCookie}; {antiforgeryCookie}");
        request.Headers.Add("X-XSRF-TOKEN", xsrfToken);

        var response = await _client.SendAsync(request);

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
    }
}
