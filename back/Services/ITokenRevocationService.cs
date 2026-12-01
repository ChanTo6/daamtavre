namespace daamtavre.api.Services;

/// <summary>
/// Lets a session be killed before its access token expires.
///
/// A JWT is self-contained: the API validates the signature and asks the database nothing,
/// which is what makes it fast and what makes "sign this person out now" impossible without
/// help. Deleting an account, resetting a password after a compromise, or revoking a
/// moderator all need to take effect immediately rather than up to Jwt:ExpiryMinutes later.
/// </summary>
public interface ITokenRevocationService
{
    /// <summary>Invalidates every access token issued to this user before now.</summary>
    void RevokeTokensIssuedBefore(string userId);

    /// <summary>True if a token issued at <paramref name="issuedAt"/> has been revoked.</summary>
    bool IsRevoked(string userId, DateTime issuedAt);
}
