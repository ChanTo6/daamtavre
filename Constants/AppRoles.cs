namespace daamtavre.api.Constants;

public static class AppRoles
{
    /// <summary>Can review reports and take content down. Seeded at startup from
    /// Admin:Emails (see Program.cs) - there is deliberately no endpoint that grants this,
    /// so an attacker who compromises an account can't promote themselves.</summary>
    public const string Admin = "Admin";
}
