using System.Net;
using System.Net.Http.Headers;
using daasrule.api.Constants;
using daasrule.api.Models;
using daasrule.api.Services;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;

namespace daasrule.api.Tests;

[Collection("Integration")]
public class AdminRoleTests : IClassFixture<CustomWebApplicationFactory>
{
    private readonly CustomWebApplicationFactory _factory;
    private readonly HttpClient _client;

    public AdminRoleTests(CustomWebApplicationFactory factory)
    {
        _factory = factory;
        _client = factory.CreateClient(new WebApplicationFactoryClientOptions
        {
            BaseAddress = new Uri("https://localhost"),
            HandleCookies = false
        });
    }

    /// <summary>Signs a token that claims the Admin role, optionally without granting the role in
    /// the database - which is what a token issued before the role was removed looks like.</summary>
    private async Task<string> AdminTokenAsync(bool grantRoleInDatabase, bool twoFactorEnabled = true)
    {
        using var scope = _factory.Services.CreateScope();
        var roles = scope.ServiceProvider.GetRequiredService<RoleManager<IdentityRole>>();
        if (!await roles.RoleExistsAsync(AppRoles.Admin))
        {
            await roles.CreateAsync(new IdentityRole(AppRoles.Admin));
        }

        var users = scope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();
        var email = $"{Guid.NewGuid():N}@test.local";
        var user = new ApplicationUser
        {
            UserName = email,
            Email = email,
            DisplayName = "Moderator",
            EmailConfirmed = true,
            TwoFactorEnabled = twoFactorEnabled,
        };
        Assert.True((await users.CreateAsync(user)).Succeeded);
        if (grantRoleInDatabase)
        {
            Assert.True((await users.AddToRoleAsync(user, AppRoles.Admin)).Succeeded);
        }

        return scope.ServiceProvider.GetRequiredService<ITokenService>().CreateToken(user, [AppRoles.Admin]);
    }

    private async Task<HttpStatusCode> GetReportsAsync(string token)
    {
        var request = new HttpRequestMessage(HttpMethod.Get, "/api/admin/reports");
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
        return (await _client.SendAsync(request)).StatusCode;
    }

    [Fact]
    public async Task AdminEndpoint_AllowsAUserWhoHoldsTheRole()
    {
        Assert.Equal(HttpStatusCode.OK, await GetReportsAsync(await AdminTokenAsync(grantRoleInDatabase: true)));
    }

    [Fact]
    public async Task AdminEndpoint_RejectsATokenWhoseRoleWasRemoved()
    {
        Assert.Equal(HttpStatusCode.Unauthorized, await GetReportsAsync(await AdminTokenAsync(grantRoleInDatabase: false)));
    }

    /// <summary>Moderator powers are worth stealing, so a moderator whose account isn't
    /// protected by an authenticator app is turned away until it is.</summary>
    [Fact]
    public async Task AdminEndpoint_RejectsAModeratorWithoutTwoFactor()
    {
        var token = await AdminTokenAsync(grantRoleInDatabase: true, twoFactorEnabled: false);
        Assert.Equal(HttpStatusCode.Forbidden, await GetReportsAsync(token));
    }
}
