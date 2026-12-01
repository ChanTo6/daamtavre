namespace daamtavre.api.Models;

/// <summary>
/// Server-side half of the refresh flow. Only a SHA-256 hash of the token is stored, so a
/// database leak doesn't hand out usable sessions - the same reason password hashes exist.
///
/// Tokens rotate: redeeming one issues a replacement and marks the old one used. If a token
/// that was already redeemed comes back, that means it leaked (the legitimate client would
/// have moved on to the replacement), so the whole chain is revoked.
/// </summary>
public class RefreshToken
{
    public int Id { get; set; }

    public string UserId { get; set; } = string.Empty;
    public ApplicationUser? User { get; set; }

    /// <summary>SHA-256 of the opaque token handed to the client, hex-encoded.</summary>
    public string TokenHash { get; set; } = string.Empty;

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime ExpiresAt { get; set; }

    public DateTime? RevokedAt { get; set; }

    /// <summary>Set when this token was rotated, pointing at the token that replaced it.</summary>
    public int? ReplacedByTokenId { get; set; }

    public bool IsActive => RevokedAt is null && DateTime.UtcNow < ExpiresAt;
}
