using daamtavre.api.Models;

namespace daamtavre.api.Services;

public interface ITokenService
{
    string CreateToken(ApplicationUser user);
}
