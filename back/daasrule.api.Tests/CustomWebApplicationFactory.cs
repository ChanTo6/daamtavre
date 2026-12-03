using Microsoft.AspNetCore.Mvc.Testing;

namespace daasrule.api.Tests;

/// <summary>Hangfire.MemoryStorage keeps its job/lock state in process-wide static fields, so
/// every CustomWebApplicationFactory instance in this test run shares the same
/// "recurring-job:recover-stuck-scans" lock that Program.cs takes on startup - running 3+ of
/// these factories concurrently (xUnit's default is to parallelize across test classes/
/// collections) makes that lock acquisition race and intermittently time out. Every test class
/// that spins up a CustomWebApplicationFactory opts into this shared collection so xUnit runs
/// them sequentially relative to each other, while still parallelizing freely against the
/// plain unit test classes that don't touch a factory at all.</summary>
[CollectionDefinition("Integration")]
public class IntegrationTestCollection : ICollectionFixture<CustomWebApplicationFactory>
{
}

/// <summary>Boots the real ASP.NET pipeline (auth, antiforgery, rate limiting, exception
/// handling) against an in-memory EF Core provider instead of PostgreSQL, and an in-memory
/// Hangfire store instead of one backed by PostgreSQL - so integration tests don't need a
/// real database. Program.cs branches to those in-memory providers when
/// ASPNETCORE_ENVIRONMENT=Testing (see Program.cs). Program.cs's startup fail-fast checks
/// (connection string, JWT key) run directly against builder.Configuration *before*
/// WebApplicationFactory's ConfigureWebHost customizations are merged in (those only take
/// effect once builder.Build() is called), so satisfying them via env vars set before the
/// host is created is the only ordering that actually works here.</summary>
public class CustomWebApplicationFactory : WebApplicationFactory<Program>
{
    public CustomWebApplicationFactory()
    {
        Environment.SetEnvironmentVariable("ASPNETCORE_ENVIRONMENT", "Testing");
        Environment.SetEnvironmentVariable("ConnectionStrings__DefaultConnection", "Host=unused;Database=unused;");
        Environment.SetEnvironmentVariable("Jwt__Key", "test-signing-key-at-least-32-characters-long");
        Environment.SetEnvironmentVariable("Jwt__Issuer", "daasrule.api.tests");
        Environment.SetEnvironmentVariable("Jwt__Audience", "daasrule.client.tests");
        Environment.SetEnvironmentVariable("RunMigrationsOnStartup", "false");
        // Every test registers or signs in from the same "IP", so the production limit of a
        // handful of auth attempts per minute would fail the run, not protect anything.
        Environment.SetEnvironmentVariable("RateLimiting__AuthPermitLimit", "1000");
    }
}
