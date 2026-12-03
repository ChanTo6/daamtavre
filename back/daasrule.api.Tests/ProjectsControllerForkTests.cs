using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using daasrule.api.Data;
using daasrule.api.DTOs.Projects;
using daasrule.api.Models;
using daasrule.api.Models.Enums;
using daasrule.api.Services;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace daasrule.api.Tests;

/// <summary>Regression coverage for fix #1: ForkProject must only copy assets whose
/// UploadStatus is Approved. Assets still Scanning (or Rejected) must never leak into a fork,
/// since forks share FilePath with the source rather than duplicating files on disk - copying
/// an unresolved-scan asset would let the fork serve a file the source project itself can't
/// download yet (or ever, if it gets rejected).</summary>
[Collection("Integration")]
public class ProjectsControllerForkTests : IClassFixture<CustomWebApplicationFactory>
{
    private readonly CustomWebApplicationFactory _factory;
    private readonly HttpClient _client;

    public ProjectsControllerForkTests(CustomWebApplicationFactory factory)
    {
        _factory = factory;
        _client = factory.CreateClient(new WebApplicationFactoryClientOptions
        {
            BaseAddress = new Uri("https://localhost"),
            HandleCookies = false
        });
    }

    private HttpRequestMessage NewAuthenticatedRequest(HttpMethod method, string url,
        string accessTokenCookie, string antiforgeryCookie, string xsrfToken, object? body = null)
    {
        var request = new HttpRequestMessage(method, url);
        if (body is not null)
        {
            request.Content = JsonContent.Create(body);
        }
        request.Headers.Add("Cookie", $"{accessTokenCookie}; {antiforgeryCookie}");
        request.Headers.Add("X-XSRF-TOKEN", xsrfToken);
        return request;
    }

    /// <summary>Seeds a published, open-for-remix source project with three assets in each
    /// possible UploadStatus directly via the DbContext - bypassing the upload endpoint
    /// (which would require a real file, virus scan job, etc.) since what's under test is
    /// the fork copy logic, not the upload pipeline.</summary>
    private async Task<int> SeedForkableProjectAsync(string ownerId)
    {
        using var scope = _factory.Services.CreateScope();
        var context = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();

        var project = new MusicProject
        {
            Title = "Source Project",
            OwnerId = ownerId,
            IsPublished = true,
            IsOpenForRemix = true,
        };
        context.MusicProjects.Add(project);
        await context.SaveChangesAsync();

        context.ProjectAssets.AddRange(
            new ProjectAsset
            {
                ProjectId = project.Id,
                AssetType = AssetType.FullTrack,
                FileName = "approved.mp3",
                FilePath = $"projects/{project.Id}/approved.mp3",
                ContentType = "audio/mpeg",
                FileSizeBytes = 100,
                UploadedById = ownerId,
                UploadStatus = AssetUploadStatus.Approved,
            },
            new ProjectAsset
            {
                ProjectId = project.Id,
                AssetType = AssetType.FullTrack,
                FileName = "scanning.mp3",
                FilePath = $"projects/{project.Id}/scanning.mp3",
                ContentType = "audio/mpeg",
                FileSizeBytes = 100,
                UploadedById = ownerId,
                UploadStatus = AssetUploadStatus.Scanning,
            },
            new ProjectAsset
            {
                ProjectId = project.Id,
                AssetType = AssetType.FullTrack,
                FileName = "rejected.mp3",
                FilePath = $"projects/{project.Id}/rejected.mp3",
                ContentType = "audio/mpeg",
                FileSizeBytes = 100,
                UploadedById = ownerId,
                UploadStatus = AssetUploadStatus.Rejected,
            });
        await context.SaveChangesAsync();

        return project.Id;
    }

    private async Task<string> RegisterUserAndGetIdAsync(string accessTokenCookie)
    {
        using var scope = _factory.Services.CreateScope();
        var context = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
        // The access_token cookie is a JWT; decode it to find the user id (sub claim) without
        // adding a new endpoint just for this test.
        var token = Uri.UnescapeDataString(accessTokenCookie.Split('=', 2)[1]);
        var jwt = new System.IdentityModel.Tokens.Jwt.JwtSecurityTokenHandler().ReadJwtToken(token);
        return jwt.Subject;
    }

    [Fact]
    public async Task ForkProject_OnlyCopiesApprovedAssets()
    {
        var ownerCookies = await AuthTestHelpers.RegisterAndGetCookiesAsync(_client);
        var ownerId = await RegisterUserAndGetIdAsync(ownerCookies.AccessTokenCookie);
        var sourceProjectId = await SeedForkableProjectAsync(ownerId);

        var forkerCookies = await AuthTestHelpers.RegisterAndGetCookiesAsync(_client, _factory);

        var forkRequest = NewAuthenticatedRequest(HttpMethod.Post, $"/api/projects/{sourceProjectId}/fork",
            forkerCookies.AccessTokenCookie, forkerCookies.AntiforgeryCookie, forkerCookies.XsrfToken,
            new
            {
                Title = "My Fork",
                Description = "A fork for testing",
                DerivationType = DerivationType.Continuation
            });

        var response = await _client.SendAsync(forkRequest);

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);

        var fork = await response.Content.ReadFromJsonAsync<MusicProjectDetailDto>();
        Assert.NotNull(fork);
        Assert.Single(fork!.Assets);
        Assert.Equal("approved.mp3", fork.Assets[0].FileName);
        Assert.Equal(AssetUploadStatus.Approved, fork.Assets[0].UploadStatus);
    }

    /// <summary>Creates a user directly and signs a token for it, rather than going through
    /// /api/auth/register: that endpoint's per-IP rate limit is shared by the whole test run.</summary>
    private async Task<(string UserId, string AccessToken)> SeedUserWithTokenAsync()
    {
        using var scope = _factory.Services.CreateScope();
        var users = scope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();
        var email = $"{Guid.NewGuid():N}@test.local";
        var user = new ApplicationUser { UserName = email, Email = email, DisplayName = "Owner", EmailConfirmed = true };
        Assert.True((await users.CreateAsync(user)).Succeeded);

        var token = scope.ServiceProvider.GetRequiredService<ITokenService>().CreateToken(user, []);
        return (user.Id, token);
    }

    private static HttpRequestMessage NewBearerRequest(HttpMethod method, string url, string accessToken, object? body = null)
    {
        var request = new HttpRequestMessage(method, url);
        if (body is not null)
        {
            request.Content = JsonContent.Create(body);
        }
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", accessToken);
        return request;
    }

    [Fact]
    public async Task GetProject_HidesUnapprovedAssetsFromVisitorsButNotFromTheOwner()
    {
        var (ownerId, ownerToken) = await SeedUserWithTokenAsync();
        var projectId = await SeedForkableProjectAsync(ownerId);

        var visitorView = await _client.GetFromJsonAsync<MusicProjectDetailDto>($"/api/projects/{projectId}");
        Assert.Equal(["approved.mp3"], visitorView!.Assets.Select(a => a.FileName));

        var ownerResponse = await _client.SendAsync(NewBearerRequest(HttpMethod.Get, $"/api/projects/{projectId}", ownerToken));
        var ownerView = await ownerResponse.Content.ReadFromJsonAsync<MusicProjectDetailDto>();
        Assert.Equal(3, ownerView!.Assets.Count);
    }

    [Fact]
    public async Task UpdateProject_RejectsAnUndefinedStatusValue()
    {
        var (ownerId, ownerToken) = await SeedUserWithTokenAsync();
        var projectId = await SeedForkableProjectAsync(ownerId);

        var response = await _client.SendAsync(NewBearerRequest(HttpMethod.Put, $"/api/projects/{projectId}", ownerToken, new
        {
            Title = "Renamed",
            ProjectType = ProjectType.LyricsOnly,
            Status = 99,
            IsOpenForRemix = true
        }));

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }
}
