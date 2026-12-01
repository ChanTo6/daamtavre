using System.Security.Claims;

namespace daamtavre.api.Extensions;

public static class ClaimsPrincipalExtensions
{
    /// <summary>The authenticated user's id (NameIdentifier claim). Throws via the null-forgiving
    /// operator if the claim is missing, matching the previous per-controller behavior.</summary>
    public static string GetUserId(this ClaimsPrincipal user) => user.FindFirstValue(ClaimTypes.NameIdentifier)!;

    /// <summary>The authenticated user's id (NameIdentifier claim), or null if absent/anonymous.</summary>
    public static string? GetUserIdOrNull(this ClaimsPrincipal user) => user.FindFirstValue(ClaimTypes.NameIdentifier);
}
