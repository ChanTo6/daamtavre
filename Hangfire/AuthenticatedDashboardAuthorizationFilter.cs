using Hangfire.Dashboard;

namespace daamtavre.api.Hangfire;

/// <summary>The Hangfire dashboard is only mapped in Development (see Program.cs), but this
/// filter is defense-in-depth: it stops the dashboard being wide open to anyone if
/// ASPNETCORE_ENVIRONMENT is ever misconfigured. There's no admin role system yet, so this
/// is "must be logged in" rather than "must be an admin" - tighten this once roles exist.</summary>
public class AuthenticatedDashboardAuthorizationFilter : IDashboardAuthorizationFilter
{
    public bool Authorize(DashboardContext context)
    {
        var httpContext = context.GetHttpContext();
        return httpContext.User.Identity?.IsAuthenticated ?? false;
    }
}
