namespace daamtavre.api.Configuration;

public class CookieSettings
{
    public const string SectionName = "Cookies";

    /// <summary>
    /// Shared parent domain (e.g. "daamtavre.com") so the access_token/XSRF-TOKEN cookies
    /// set by the API are also visible to a frontend hosted on a different subdomain.
    /// Leave unset for same-origin deployments, where the default host-only cookie works.
    /// </summary>
    public string? Domain { get; set; }
}
