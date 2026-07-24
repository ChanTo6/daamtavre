using daamtavre.api.Models;

namespace daamtavre.api.Services;

public record RefreshResult(string AccessToken, string RefreshToken, ApplicationUser User);

public interface IRefreshTokenService
{
    /// <summary>Issues a new refresh token for a freshly authenticated user.</summary>
    Task<string> IssueAsync(ApplicationUser user);

    /// <summary>Redeems a refresh token, rotating it. Returns null when the token is
    /// unknown, expired, revoked or already used.</summary>
    Task<RefreshResult?> RedeemAsync(string refreshToken);

    /// <summary>Revokes a single token (sign-out).</summary>
    Task RevokeAsync(string refreshToken);

    /// <summary>Revokes every active token for a user - used when a password reset or
    /// account deletion has to end all their sessions at once, on every device.</summary>
    Task RevokeAllForUserAsync(string userId);
}
