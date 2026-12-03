using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using daasrule.api.Controllers;
using daasrule.api.Data;
using daasrule.api.DTOs.Auth;
using daasrule.api.DTOs.Projects;
using daasrule.api.Models;
using daasrule.api.Models.Enums;
using daasrule.api.Services;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace daasrule.api.Tests;

/// <summary>In-app playback: the stream-token endpoint applies the same visibility rules as a
/// download, and the stream endpoint trusts nothing but a valid token for that exact asset -
/// while still re-checking visibility on every request.</summary>
[Collection("Integration")]
public class AssetStreamingTests : IClassFixture<CustomWebApplicationFactory>, IDisposable
{
    private static readonly byte[] AudioBytes = Enumerable.Range(0, 1000).Select(i => (byte)(i % 251)).ToArray();

    private readonly CustomWebApplicationFactory _factory;
    private readonly HttpClient _client;
    private readonly List<string> _filesToDelete = [];

    public AssetStreamingTests(CustomWebApplicationFactory factory)
    {
        _factory = factory;
        _client = factory.CreateClient(new WebApplicationFactoryClientOptions
        {
            BaseAddress = new Uri("https://localhost"),
            HandleCookies = false
        });
    }

    public void Dispose()
    {
        foreach (var path in _filesToDelete.Where(File.Exists))
        {
            File.Delete(path);
        }
    }

    private async Task<HttpResponseMessage> GetAsync(string url, string? accessToken = null, RangeHeaderValue? range = null)
    {
        using var request = new HttpRequestMessage(HttpMethod.Get, url);
        request.Headers.Add(AuthController.ClientTypeHeader, AuthController.NativeClientType);
        if (accessToken is not null)
        {
            request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", accessToken);
        }
        request.Headers.Range = range;
        return await _client.SendAsync(request);
    }

    private async Task<AuthResponse> RegisterAsync()
    {
        using var request = new HttpRequestMessage(HttpMethod.Post, "/api/auth/register")
        {
            Content = JsonContent.Create(new
            {
                Email = $"{Guid.NewGuid():N}@example.com",
                Password = AuthTestHelpers.TestPassword,
                DisplayName = "Listener",
                ConfirmsMinimumAge = true
            })
        };
        request.Headers.Add(AuthController.ClientTypeHeader, AuthController.NativeClientType);
        var response = await _client.SendAsync(request);
        response.EnsureSuccessStatusCode();
        return (await response.Content.ReadFromJsonAsync<AuthResponse>())!;
    }

    /// <summary>A project owned by <paramref name="ownerId"/> with one asset whose file really
    /// exists on disk (the endpoints 404 when it does not).</summary>
    private async Task<(int ProjectId, int AssetId)> SeedAsync(
        string ownerId, bool published, string extension = ".mp3",
        AssetUploadStatus status = AssetUploadStatus.Approved)
    {
        using var scope = _factory.Services.CreateScope();
        var context = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
        var storage = scope.ServiceProvider.GetRequiredService<IFileStorageService>();

        var project = new MusicProject { Title = "Playable", OwnerId = ownerId, IsPublished = published };
        context.MusicProjects.Add(project);
        await context.SaveChangesAsync();

        var relativePath = $"stream-tests/{Guid.NewGuid():N}{extension}";
        var fullPath = storage.GetFullPath(relativePath);
        Directory.CreateDirectory(Path.GetDirectoryName(fullPath)!);
        await File.WriteAllBytesAsync(fullPath, AudioBytes);
        _filesToDelete.Add(fullPath);

        var asset = new ProjectAsset
        {
            ProjectId = project.Id,
            AssetType = extension == ".mp3" ? AssetType.FullTrack : AssetType.Lyrics,
            FileName = "track" + extension,
            FilePath = relativePath,
            ContentType = AssetTypeRules.GetContentType(extension),
            FileSizeBytes = AudioBytes.Length,
            UploadedById = ownerId,
            UploadStatus = status,
        };
        context.ProjectAssets.Add(asset);
        await context.SaveChangesAsync();

        return (project.Id, asset.Id);
    }

    private static string TokenUrl(int projectId, int assetId) =>
        $"/api/projects/{projectId}/assets/{assetId}/stream-token";

    private static string StreamUrl(int projectId, int assetId, string token) =>
        $"/api/projects/{projectId}/assets/{assetId}/stream?token={Uri.EscapeDataString(token)}";

    private async Task<string> GetTokenAsync(int projectId, int assetId, string? accessToken = null)
    {
        var response = await GetAsync(TokenUrl(projectId, assetId), accessToken);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var dto = (await response.Content.ReadFromJsonAsync<AssetStreamTokenDto>())!;
        Assert.True(dto.ExpiresAt > DateTimeOffset.UtcNow);
        return dto.Token;
    }

    [Fact]
    public async Task PublishedTrack_StreamsToAnonymousListeners_WithRangeSupport()
    {
        var owner = await RegisterAsync();
        var (projectId, assetId) = await SeedAsync(owner.UserId, published: true);

        var token = await GetTokenAsync(projectId, assetId);

        var whole = await GetAsync(StreamUrl(projectId, assetId, token));
        Assert.Equal(HttpStatusCode.OK, whole.StatusCode);
        Assert.Equal("audio/mpeg", whole.Content.Headers.ContentType?.MediaType);
        Assert.Contains("bytes", whole.Headers.AcceptRanges);
        // Inline, not an attachment: the player plays it rather than the OS saving it.
        Assert.Null(whole.Content.Headers.ContentDisposition);
        Assert.Equal(AudioBytes, await whole.Content.ReadAsByteArrayAsync());

        var partial = await GetAsync(StreamUrl(projectId, assetId, token), range: new RangeHeaderValue(100, 199));
        Assert.Equal(HttpStatusCode.PartialContent, partial.StatusCode);
        Assert.Equal(AudioBytes[100..200], await partial.Content.ReadAsByteArrayAsync());
    }

    [Fact]
    public async Task DraftTrack_TokenOnlyForContributors_AndTheirTokenStreams()
    {
        var owner = await RegisterAsync();
        var stranger = await RegisterAsync();
        var (projectId, assetId) = await SeedAsync(owner.UserId, published: false);

        Assert.Equal(HttpStatusCode.NotFound, (await GetAsync(TokenUrl(projectId, assetId))).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await GetAsync(TokenUrl(projectId, assetId), stranger.AccessToken)).StatusCode);

        var token = await GetTokenAsync(projectId, assetId, owner.AccessToken);

        // The stream request itself carries no credentials - like a real audio player.
        var response = await GetAsync(StreamUrl(projectId, assetId, token));
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }

    [Fact]
    public async Task Token_IsBoundToItsAsset()
    {
        var owner = await RegisterAsync();
        var (projectId, assetId) = await SeedAsync(owner.UserId, published: false);
        var (otherProjectId, otherAssetId) = await SeedAsync(owner.UserId, published: false);

        var token = await GetTokenAsync(projectId, assetId, owner.AccessToken);

        Assert.Equal(HttpStatusCode.NotFound, (await GetAsync(StreamUrl(otherProjectId, otherAssetId, token))).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await GetAsync(StreamUrl(projectId, otherAssetId, token))).StatusCode);
    }

    [Theory]
    [InlineData("")]
    [InlineData("not-a-token")]
    public async Task Stream_WithoutAValidToken_IsNotFound(string token)
    {
        var owner = await RegisterAsync();
        var (projectId, assetId) = await SeedAsync(owner.UserId, published: true);

        var response = await GetAsync(StreamUrl(projectId, assetId, token));

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }

    [Fact]
    public async Task Stream_StopsOnceTheProjectIsHidden_EvenWithAnUnexpiredToken()
    {
        var owner = await RegisterAsync();
        var (projectId, assetId) = await SeedAsync(owner.UserId, published: true);
        var anonymousToken = await GetTokenAsync(projectId, assetId);

        using (var scope = _factory.Services.CreateScope())
        {
            var context = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
            var project = await context.MusicProjects.SingleAsync(p => p.Id == projectId);
            project.IsPublished = false;
            await context.SaveChangesAsync();
        }

        Assert.Equal(HttpStatusCode.NotFound, (await GetAsync(StreamUrl(projectId, assetId, anonymousToken))).StatusCode);
    }

    [Fact]
    public async Task DocumentsAndUnapprovedAudio_AreNotPlayable()
    {
        var owner = await RegisterAsync();
        var (docProjectId, docAssetId) = await SeedAsync(owner.UserId, published: true, extension: ".pdf");
        var (scanProjectId, scanAssetId) = await SeedAsync(owner.UserId, published: true, status: AssetUploadStatus.Scanning);

        Assert.Equal(HttpStatusCode.NotFound, (await GetAsync(TokenUrl(docProjectId, docAssetId))).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await GetAsync(TokenUrl(scanProjectId, scanAssetId))).StatusCode);

        // Documents still download as before.
        var download = await GetAsync($"/api/projects/{docProjectId}/assets/{docAssetId}/download");
        Assert.Equal(HttpStatusCode.OK, download.StatusCode);
    }
}
