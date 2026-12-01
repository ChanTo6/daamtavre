using daamtavre.api.Models;

namespace daamtavre.api.Services;

public interface ITokenService
{
    /// <summary>Builds the access token. <paramref name="roles"/> must be the user's current
    /// roles - authorization sees only what the token carries, so omitting them silently
    /// makes every [Authorize(Roles = ...)] endpoint unreachable.</summary>
    string CreateToken(ApplicationUser user, IEnumerable<string>? roles = null);
}
