using daamtavre.api.Configuration;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Options;

namespace daamtavre.api.Services;

/// <summary>
/// Keeps a short-lived list of "every token this user held before time T is void".
///
/// Entries only need to outlive the access tokens they invalidate, so they expire after
/// Jwt:ExpiryMinutes plus a margin - the list stays tiny no matter how many users there are,
/// because only recently-revoked accounts appear in it.
///
/// This is in-process memory, which is correct for the current deployment (uploads live on
/// the API's local disk, so it is already single-instance) but would need a distributed
/// cache the moment a second replica exists - otherwise a revocation recorded on one
/// instance wouldn't be seen by the other. That is called out in the README's scaling notes.
/// </summary>
public class TokenRevocationService : ITokenRevocationService
{
    private readonly IMemoryCache _cache;
    private readonly TimeSpan _entryLifetime;

    public TokenRevocationService(IMemoryCache cache, IOptions<JwtSettings> jwtSettings)
    {
        _cache = cache;
        // The extra minutes cover JwtBearer's clock-skew allowance, so an entry can't expire
        // while a token it was meant to kill is still being accepted.
        _entryLifetime = TimeSpan.FromMinutes(jwtSettings.Value.ExpiryMinutes + 5);
    }

    private static string KeyFor(string userId) => $"revoked-before:{userId}";

    public void RevokeTokensIssuedBefore(string userId)
    {
        _cache.Set(KeyFor(userId), DateTime.UtcNow, _entryLifetime);
    }

    public bool IsRevoked(string userId, DateTime issuedAt)
    {
        if (!_cache.TryGetValue(KeyFor(userId), out DateTime revokedAt))
        {
            return false;
        }

        // `iat` has one-second resolution, so a token minted in the same second as the
        // revocation would otherwise look older than it is and be rejected. That matters
        // for password reset, where the user signs in again immediately afterwards.
        return issuedAt < revokedAt.AddSeconds(-1);
    }
}
