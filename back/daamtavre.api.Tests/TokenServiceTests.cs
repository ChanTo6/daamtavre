using System.IdentityModel.Tokens.Jwt;
using daamtavre.api.Configuration;
using daamtavre.api.Models;
using daamtavre.api.Services;
using Microsoft.Extensions.Options;

namespace daamtavre.api.Tests;

public class TokenServiceTests
{
    private static JwtSettings ValidSettings => new()
    {
        Issuer = "daamtavre.api",
        Audience = "daamtavre.client",
        Key = "this-is-a-test-signing-key-at-least-32-chars",
        ExpiryMinutes = 60,
    };

    private static ApplicationUser TestUser => new()
    {
        Id = "user-1",
        Email = "a@b.com",
        UserName = "a@b.com",
        DisplayName = "Alice",
    };

    [Fact]
    public void CreateToken_IncludesExpectedClaims()
    {
        var service = new TokenService(Options.Create(ValidSettings));

        var token = service.CreateToken(TestUser);
        var jwt = new JwtSecurityTokenHandler().ReadJwtToken(token);

        Assert.Equal("user-1", jwt.Subject);
        Assert.Equal("a@b.com", jwt.Claims.First(c => c.Type == "email").Value);
        Assert.Equal("Alice", jwt.Claims.First(c => c.Type == "displayName").Value);
    }

    [Fact]
    public void CreateToken_SetsIssuerAudienceAndExpiry()
    {
        var settings = ValidSettings;
        var service = new TokenService(Options.Create(settings));

        var token = service.CreateToken(TestUser);
        var jwt = new JwtSecurityTokenHandler().ReadJwtToken(token);

        Assert.Equal(settings.Issuer, jwt.Issuer);
        Assert.Contains(settings.Audience, jwt.Audiences);
        Assert.True(jwt.ValidTo > DateTime.UtcNow.AddMinutes(settings.ExpiryMinutes - 1));
        Assert.True(jwt.ValidTo <= DateTime.UtcNow.AddMinutes(settings.ExpiryMinutes + 1));
    }
}
