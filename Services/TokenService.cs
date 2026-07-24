using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using daamtavre.api.Configuration;
using daamtavre.api.Models;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.Tokens;

namespace daamtavre.api.Services;

public class TokenService : ITokenService
{
    private readonly JwtSettings _jwtSettings;

    public TokenService(IOptions<JwtSettings> jwtSettings)
    {
        _jwtSettings = jwtSettings.Value;
    }

    public string CreateToken(ApplicationUser user, IEnumerable<string>? roles = null)
    {
        var claims = new List<Claim>
        {
            new(JwtRegisteredClaimNames.Sub, user.Id),
            new(JwtRegisteredClaimNames.Email, user.Email ?? string.Empty),
            new(ClaimTypes.NameIdentifier, user.Id),
            new(ClaimTypes.Name, user.UserName ?? string.Empty),
            new("displayName", user.DisplayName),

            // Set explicitly rather than relying on the handler: ITokenRevocationService
            // compares this against the moment a user's sessions were killed, so a missing
            // or differently-formatted `iat` would silently disable revocation.
            new(JwtRegisteredClaimNames.Iat,
                DateTimeOffset.UtcNow.ToUnixTimeSeconds().ToString(),
                ClaimValueTypes.Integer64),

            // Distinct per token, so two tokens issued in the same second are still
            // distinguishable in logs.
            new(JwtRegisteredClaimNames.Jti, Guid.NewGuid().ToString())
        };

        // Without these, [Authorize(Roles = ...)] can never match: JwtBearer builds the
        // principal purely from the token, so a role that isn't in the token doesn't exist
        // as far as authorization is concerned. Every caller must pass the user's current
        // roles - the default is null only so the existing unit tests keep compiling.
        foreach (var role in roles ?? [])
        {
            claims.Add(new Claim(ClaimTypes.Role, role));
        }

        var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(_jwtSettings.Key));
        var creds = new SigningCredentials(key, SecurityAlgorithms.HmacSha256);

        var token = new JwtSecurityToken(
            issuer: _jwtSettings.Issuer,
            audience: _jwtSettings.Audience,
            claims: claims,
            expires: DateTime.UtcNow.AddMinutes(_jwtSettings.ExpiryMinutes),
            signingCredentials: creds);

        return new JwtSecurityTokenHandler().WriteToken(token);
    }
}
