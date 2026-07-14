namespace daamtavre.api.Constants;

/// <summary>Centralizes the literal cookie names scattered across Program.cs, AuthController,
/// and tests. Pure constant centralization - changing a value here changes what's sent over
/// the wire, so these must stay byte-for-byte identical to the previous literals.</summary>
internal static class CookieNames
{
    public const string AccessToken = "access_token";
    public const string XsrfToken = "XSRF-TOKEN";
    public const string Antiforgery = "__daamtavre-af";
}
