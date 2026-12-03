using System.Net;
using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using daasrule.api.Configuration;
using daasrule.api.Constants;
using daasrule.api.Data;
using daasrule.api.Hangfire;
using daasrule.api.Hubs;
using daasrule.api.Models;
using daasrule.api.Services;
using Hangfire;
using Hangfire.Dashboard;
using Hangfire.MemoryStorage;
using Hangfire.PostgreSql;
using Microsoft.AspNetCore.Antiforgery;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using Microsoft.OpenApi.Models;
using System.Threading.RateLimiting;

var builder = WebApplication.CreateBuilder(args);

// Dev-only stand-ins (unscanned uploads, reset links written to the log) are allowed only here.
// Keying the guards off IsProduction() alone would let a Staging deployment use them silently.
var isLocalEnvironment = builder.Environment.IsDevelopment() || builder.Environment.IsEnvironment("Testing");

// Reads the Sentry:Dsn/Sentry:TracesSampleRate config section automatically. The DSN is not
// set in any committed appsettings file (set it via `dotnet user-secrets` locally or the
// Sentry__Dsn environment variable elsewhere) - it's not highly sensitive (write-only,
// rate-limitable) but committing it is still inconsistent with how the JWT key/connection
// string are handled. Registered as a hosting-level wrapper, so it still captures exceptions
// that UseExceptionHandler below also handles, and exceptions thrown before the rest of the
// pipeline is even built.
builder.WebHost.UseSentry(options =>
{
    options.Release = typeof(Program).Assembly.GetName().Version?.ToString();
});

// Sets a deliberate, modest ceiling for ordinary JSON request bodies so a future endpoint
// that forgets to think about body size doesn't inherit Kestrel's much larger implicit
// default. Upload endpoints explicitly opt into a bigger limit via [RequestSizeLimit], which
// overrides this per-request regardless of the server-wide value set here.
builder.WebHost.ConfigureKestrel(options =>
{
    options.Limits.MaxRequestBodySize = 1_000_000;
});

// Add services to the container.

builder.Services.AddControllers();

// Connection string is intentionally absent from appsettings*.json (DB host/credentials
// are environment-specific). Supply it via `dotnet user-secrets` locally or the
// ConnectionStrings__DefaultConnection environment variable in other environments.
var connectionString = builder.Configuration.GetConnectionString("DefaultConnection");
if (string.IsNullOrWhiteSpace(connectionString))
{
    throw new InvalidOperationException(
        "ConnectionStrings:DefaultConnection is not set. Configure it via `dotnet user-secrets set ConnectionStrings:DefaultConnection \"...\"` locally, or the ConnectionStrings__DefaultConnection environment variable elsewhere.");
}

// Integration tests run with ASPNETCORE_ENVIRONMENT=Testing and use EF Core's InMemory
// provider instead of a real PostgreSQL - registering both providers in the same service
// provider throws, so this is a straight branch rather than a post-hoc service override.
builder.Services.AddDbContext<ApplicationDbContext>(options =>
{
    if (builder.Environment.IsEnvironment("Testing"))
    {
        options.UseInMemoryDatabase("daasrule-tests");
    }
    else
    {
        options.UseNpgsql(connectionString, npgsql => npgsql.EnableRetryOnFailure());
    }
});

builder.Services
    .AddIdentityCore<ApplicationUser>(options =>
    {
        options.Password.RequiredLength = 8;
        options.User.RequireUniqueEmail = true;

        // Locks an account out after repeated failed login attempts to slow down
        // brute-force/credential-stuffing attempts against /auth/login.
        options.Lockout.MaxFailedAccessAttempts = 5;
        options.Lockout.DefaultLockoutTimeSpan = TimeSpan.FromMinutes(15);
        options.Lockout.AllowedForNewUsers = true;
    })
    .AddRoles<IdentityRole>()
    .AddEntityFrameworkStores<ApplicationDbContext>()
    .AddSignInManager()
    // Password-reset, email-confirmation and authenticator (2FA) tokens. Without these,
    // GeneratePasswordResetTokenAsync throws and "forgot password" fails for real accounts.
    .AddDefaultTokenProviders();

// Covers emailed password-reset and email-confirmation links.
builder.Services.Configure<DataProtectionTokenProviderOptions>(options =>
    options.TokenLifespan = TimeSpan.FromHours(3));

// The keys that sign those links and the 2FA login step must survive a container restart,
// or every link sent before a redeploy stops working. Production points this at a volume.
var dataProtectionKeysPath = builder.Configuration["DataProtection:KeysPath"];
if (!string.IsNullOrWhiteSpace(dataProtectionKeysPath))
{
    builder.Services.AddDataProtection()
        .SetApplicationName("daasrule")
        .PersistKeysToFileSystem(new DirectoryInfo(dataProtectionKeysPath));
}

builder.Services.Configure<JwtSettings>(builder.Configuration.GetSection(JwtSettings.SectionName));
var jwtSettings = builder.Configuration.GetSection(JwtSettings.SectionName).Get<JwtSettings>()!;

// Fail fast if the JWT signing key was never supplied — appsettings*.json intentionally
// ships an empty value so a real secret can't accidentally end up committed to source
// control. Set it via `dotnet user-secrets` locally or the Jwt__Key environment variable
// elsewhere; shipping a guessable/placeholder key would let anyone who has seen this repo
// forge valid login tokens for any user.
if (string.IsNullOrWhiteSpace(jwtSettings.Key) || jwtSettings.Key.StartsWith("REPLACE_", StringComparison.OrdinalIgnoreCase) || jwtSettings.Key.Length < 32)
{
    throw new InvalidOperationException(
        "Jwt:Key is missing or too short. Set it via `dotnet user-secrets set Jwt:Key \"...\"` locally, or the Jwt__Key environment variable elsewhere (at least 32 characters).");
}

builder.Services
    .AddAuthentication(options =>
    {
        options.DefaultAuthenticateScheme = JwtBearerDefaults.AuthenticationScheme;
        options.DefaultChallengeScheme = JwtBearerDefaults.AuthenticationScheme;
    })
    .AddJwtBearer(options =>
    {
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidateAudience = true,
            ValidateLifetime = true,
            ValidateIssuerSigningKey = true,
            ValidIssuer = jwtSettings.Issuer,
            ValidAudience = jwtSettings.Audience,
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtSettings.Key)),

            // The default allows five minutes of clock drift, which quietly extends every
            // token's life by that much. Thirty seconds is plenty between a server and a
            // phone that both sync time from the network.
            ClockSkew = TimeSpan.FromSeconds(30)
        };

        // The JWT now lives in an HttpOnly cookie rather than being readable by client JS,
        // so pull it from the cookie when no Authorization header is present.
        options.Events = new JwtBearerEvents
        {
            OnMessageReceived = context =>
            {
                if (!string.IsNullOrEmpty(context.Token))
                {
                    return Task.CompletedTask;
                }

                // The browser WebSocket API can't set an Authorization header, so SignalR
                // clients that authenticate with a bearer token (the Expo app - it has no
                // cookie jar) put it in the query string instead. Restricted to the hub
                // path: accepting tokens from the query string on ordinary endpoints would
                // leak them into access logs, proxy logs and Referer headers.
                var queryToken = context.Request.Query["access_token"];
                if (!string.IsNullOrEmpty(queryToken) && context.HttpContext.Request.Path.StartsWithSegments("/hubs"))
                {
                    context.Token = queryToken;
                    return Task.CompletedTask;
                }

                if (context.Request.Cookies.TryGetValue(CookieNames.AccessToken, out var cookieToken))
                {
                    context.Token = cookieToken;
                }
                return Task.CompletedTask;
            },

            // A JWT is self-contained, so deleting an account or resetting a compromised
            // password would otherwise leave every already-issued token working until it
            // expired. This is the one check that makes "sign out everywhere" immediate.
            OnTokenValidated = async context =>
            {
                var userId = context.Principal?.FindFirstValue(ClaimTypes.NameIdentifier);
                var issuedAtClaim = context.Principal?.FindFirstValue(JwtRegisteredClaimNames.Iat);

                if (string.IsNullOrEmpty(userId) || !long.TryParse(issuedAtClaim, out var issuedAtUnix))
                {
                    // A token without the claims this depends on can't be checked, so it
                    // isn't trusted.
                    context.Fail("Token is missing the claims required for revocation checks.");
                    return;
                }

                var services = context.HttpContext.RequestServices;
                var logger = services.GetRequiredService<ILogger<Program>>();

                if (services.GetRequiredService<ITokenRevocationService>()
                    .IsRevoked(userId, DateTimeOffset.FromUnixTimeSeconds(issuedAtUnix).UtcDateTime))
                {
                    logger.LogWarning(
                        "Revoked access token presented for user {UserId} from {RemoteIp} on {Path}",
                        userId, context.HttpContext.Connection.RemoteIpAddress, context.HttpContext.Request.Path);
                    context.Fail("This session has been revoked.");
                    return;
                }

                // Moderator rights are re-checked against the database instead of trusting the
                // role baked into the token, so removing someone from the Admin role takes
                // effect immediately rather than when their token expires. Only admin tokens
                // pay for this lookup. The client refreshes and gets a token without the role.
                if (context.Principal!.IsInRole(AppRoles.Admin))
                {
                    var userManager = services.GetRequiredService<UserManager<ApplicationUser>>();
                    var user = await userManager.FindByIdAsync(userId);
                    if (user is null || user.IsDeleted || !await userManager.IsInRoleAsync(user, AppRoles.Admin))
                    {
                        logger.LogWarning("Token for user {UserId} claims the Admin role the user no longer has", userId);
                        context.Fail("The Admin role on this token is no longer valid.");
                    }
                }
            }
        };
    });

builder.Services.AddAuthorization();

builder.Services.Configure<CookieSettings>(builder.Configuration.GetSection(CookieSettings.SectionName));
var cookieSettings = builder.Configuration.GetSection(CookieSettings.SectionName).Get<CookieSettings>() ?? new CookieSettings();

// A leftover placeholder here wouldn't fail like a missing JWT key would - the browser would
// just silently refuse to set/send cookies with an invalid Domain, breaking auth in a way
// that's confusing to diagnose. Fail fast instead.
if (cookieSettings.Domain?.StartsWith("REPLACE_", StringComparison.OrdinalIgnoreCase) == true)
{
    throw new InvalidOperationException(
        "Cookies:Domain is still set to its placeholder value. Set it to the shared parent domain (e.g. \"daasrule.com\") if the frontend and API are on different subdomains, or remove the setting entirely for a same-origin deployment.");
}

builder.Services.AddAntiforgery(options =>
{
    options.HeaderName = "X-XSRF-TOKEN";
    options.Cookie.Name = CookieNames.Antiforgery;
    options.Cookie.SameSite = SameSiteMode.Strict;
    options.Cookie.SecurePolicy = builder.Environment.IsDevelopment()
        ? CookieSecurePolicy.None
        : CookieSecurePolicy.Always;
    if (!string.IsNullOrWhiteSpace(cookieSettings.Domain))
    {
        options.Cookie.Domain = cookieSettings.Domain;
    }
});

builder.Services.AddScoped<ITokenService, TokenService>();
builder.Services.AddScoped<IRefreshTokenService, RefreshTokenService>();
builder.Services.AddMemoryCache();
builder.Services.AddSingleton<ITokenRevocationService, TokenRevocationService>();
builder.Services.AddScoped<IAccountDeletionService, AccountDeletionService>();
builder.Services.AddScoped<AccountEmailService>();
builder.Services.AddScoped<IContentModerationService, ContentModerationService>();
builder.Services.AddScoped<IFileStorageService, FileStorageService>();
builder.Services.AddScoped<IProjectAccessService, ProjectAccessService>();
builder.Services.AddScoped<IRatingService, RatingService>();
builder.Services.AddScoped<IProjectContributorsService, ProjectContributorsService>();
builder.Services.AddScoped<AssetScanService>();

// ClamAv:Host is unset until clamd is actually stood up - until then uploads are approved
// without being scanned (NullVirusScanner), but the rest of the pipeline (statuses, Hangfire
// job, SignalR notifications) is fully wired so swapping in ClamAvVirusScanner later is just config.
if (string.IsNullOrWhiteSpace(builder.Configuration["ClamAv:Host"]))
{
    // Letting uploads bypass scanning is acceptable for local/dev work but must never happen
    // silently in a deployed environment - fail fast the same way the JWT key/connection string do.
    if (!isLocalEnvironment)
    {
        throw new InvalidOperationException(
            "ClamAv:Host is not set. Uploads would be accepted without virus scanning. Configure ClamAv:Host (and ClamAv:Port if not the 3310 default) via an environment variable before deploying.");
    }

    builder.Services.AddScoped<IVirusScanner, NullVirusScanner>();
}
else
{
    builder.Services.AddScoped<IVirusScanner, ClamAvVirusScanner>();
}

// Password reset is only real if the mail actually leaves the building. Without SMTP the
// reset link exists solely in a server log, which is no use to the person locked out - and
// worse than no reset flow at all, because the UI promises an email that never arrives.
if (string.IsNullOrWhiteSpace(builder.Configuration["Smtp:Host"]))
{
    // LoggingEmailSender writes the reset token into the log, so it is a local-only tool.
    if (!isLocalEnvironment)
    {
        throw new InvalidOperationException(
            "Smtp:Host is not set. Password reset emails would be written to the log instead of " +
            "being delivered, leaving users unable to recover their accounts. Configure Smtp:Host " +
            "(and Smtp:From/UserName/Password as your provider requires) before deploying.");
    }

    builder.Services.AddScoped<IEmailSender, LoggingEmailSender>();
}
else
{
    builder.Services.AddScoped<IEmailSender, SmtpEmailSender>();
}

// Without a template the reset email carries the raw token instead of a link.
if (!isLocalEnvironment &&
    builder.Configuration["PasswordReset:UrlTemplate"]?.StartsWith("https://", StringComparison.OrdinalIgnoreCase) != true)
{
    throw new InvalidOperationException(
        "PasswordReset:UrlTemplate must be set to an https:// URL containing {token} and {email} before deploying.");
}

if (!isLocalEnvironment &&
    builder.Configuration["EmailConfirmation:UrlTemplate"]?.StartsWith("https://", StringComparison.OrdinalIgnoreCase) != true)
{
    throw new InvalidOperationException(
        "EmailConfirmation:UrlTemplate must be set to an https:// URL containing {userId} and {token} before deploying.");
}

builder.Services.AddSignalR();

// Integration tests run with ASPNETCORE_ENVIRONMENT=Testing and have no real PostgreSQL to
// point Hangfire's storage at - they get an in-memory job store instead so RecurringJob.AddOrUpdate
// below (and any BackgroundJob.Enqueue call hit during a test) doesn't require real connectivity.
builder.Services.AddHangfire(config =>
{
    config
        .SetDataCompatibilityLevel(CompatibilityLevel.Version_180)
        .UseSimpleAssemblyNameTypeSerializer()
        .UseRecommendedSerializerSettings();

    if (builder.Environment.IsEnvironment("Testing"))
    {
        config.UseMemoryStorage();
    }
    else
    {
        config.UsePostgreSqlStorage(storage => storage.UseNpgsqlConnection(connectionString));
    }
});
builder.Services.AddHangfireServer();

// The web build (Expo's web export) is typically served from a different origin than the
// API, so CORS must be explicitly opened for it. Origins come from config
// (Cors:AllowedOrigins) rather than being hardcoded, since the production frontend domain
// isn't known at this layer.
var allowedOrigins = builder.Configuration.GetSection("Cors:AllowedOrigins").Get<string[]>() ?? [];

// An unreplaced "REPLACE_..." placeholder here would otherwise pass the `Length > 0` check
// below and get handed to WithOrigins() as a literal, malformed origin - CORS would then
// fail in a confusing way (every cross-origin request silently rejected) instead of the
// app refusing to start, which is what happens for the other prod placeholders.
if (builder.Environment.IsProduction() &&
    allowedOrigins.Any(o => o.StartsWith("REPLACE_", StringComparison.OrdinalIgnoreCase)))
{
    throw new InvalidOperationException(
        "Cors:AllowedOrigins still contains an unreplaced \"REPLACE_...\" placeholder. Set it to the real production frontend URL(s) before deploying.");
}

if (builder.Environment.IsProduction() &&
    builder.Configuration["AllowedHosts"]?.StartsWith("REPLACE_", StringComparison.OrdinalIgnoreCase) == true)
{
    throw new InvalidOperationException(
        "AllowedHosts is still set to its placeholder value. Set it to the real production hostname before deploying.");
}

// The container only serves plain HTTP (see Dockerfile) and expects a TLS-terminating
// reverse proxy/load balancer in front of it in every real deployment. Without this, the
// app never sees the original client IP/scheme: rate limiting below (which partitions by
// RemoteIpAddress) would key everything off the proxy's IP instead of the real client, and
// UseHttpsRedirection could loop-redirect behind a proxy that already terminated TLS.
// Configure the proxy's IP (or the private network/CIDR it sits on) via the
// TrustedProxies__Addresses / TrustedProxies__Networks environment variables - only
// forwarded headers from these trusted sources are honored.
var trustedProxyAddresses = builder.Configuration.GetSection("TrustedProxies:Addresses").Get<string[]>() ?? [];
var trustedProxyNetworks = builder.Configuration.GetSection("TrustedProxies:Networks").Get<string[]>() ?? [];

// This used to be a warning, which badly understated the consequence. The container serves
// plain HTTP, so without honored forwarded headers the app never sees an HTTPS request -
// and the antiforgery cookie's SecurePolicy.Always then throws on *every* request, including
// GETs, because the XSRF-TOKEN cookie is issued unconditionally. The result is a 100% 500
// rate on a deployment that started up "successfully". Refusing to start is far kinder than
// starting and serving nothing but errors.
if (builder.Environment.IsProduction() && trustedProxyAddresses.Length == 0 && trustedProxyNetworks.Length == 0)
{
    throw new InvalidOperationException(
        "No TrustedProxies:Addresses/Networks configured in Production. The app serves plain " +
        "HTTP behind a TLS-terminating proxy, so without trusting that proxy's forwarded " +
        "headers every request fails (the antiforgery system requires an HTTPS request) and " +
        "per-IP rate limiting keys off the proxy instead of the real client. Set " +
        "TrustedProxies__Addresses__0 (or TrustedProxies__Networks__0) to the proxy's address.");
}

builder.Services.Configure<ForwardedHeadersOptions>(options =>
{
    options.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;

    foreach (var address in trustedProxyAddresses)
    {
        if (IPAddress.TryParse(address, out var ip))
        {
            options.KnownProxies.Add(ip);
        }
    }

    foreach (var network in trustedProxyNetworks)
    {
        var parts = network.Split('/');
        if (parts.Length == 2 && IPAddress.TryParse(parts[0], out var prefix) && int.TryParse(parts[1], out var prefixLength))
        {
            options.KnownIPNetworks.Add(new System.Net.IPNetwork(prefix, prefixLength));
        }
    }
});

builder.Services.AddCors(options =>
{
    options.AddPolicy("Frontend", policy =>
    {
        if (allowedOrigins.Length > 0)
        {
            policy.WithOrigins(allowedOrigins)
                .WithHeaders("Content-Type", "Authorization", "X-XSRF-TOKEN", "X-Client-Type")
                .WithMethods("GET", "POST", "PUT", "PATCH", "DELETE")
                .AllowCredentials();
        }
    });
});

// Throttles /api/auth/login and /api/auth/register per client IP so Identity's account
// lockout (5 failed attempts/15 min, per-account) isn't the only defense against
// brute-force/credential-stuffing - this also caps the request rate before it ever
// reaches the password check. Configurable only so integration tests, which share one
// client address, can make more than ten auth calls a minute.
var authPermitLimit = builder.Configuration.GetValue("RateLimiting:AuthPermitLimit", 10);
builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    options.OnRejected = (context, _) =>
    {
        var http = context.HttpContext;
        http.RequestServices.GetRequiredService<ILogger<Program>>().LogWarning(
            "Rate limit hit on {Method} {Path} by user {UserId} from {RemoteIp}",
            http.Request.Method, http.Request.Path,
            http.User.FindFirstValue(ClaimTypes.NameIdentifier), http.Connection.RemoteIpAddress);
        return ValueTask.CompletedTask;
    };
    options.AddPolicy("auth", httpContext => RateLimitPartition.GetFixedWindowLimiter(
        partitionKey: httpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown",
        factory: _ => new FixedWindowRateLimiterOptions
        {
            Window = TimeSpan.FromMinutes(1),
            PermitLimit = authPermitLimit,
            QueueLimit = 0
        }));

    // File uploads are more expensive (disk I/O, virus scan job, storage quota) than a
    // typical request, so they get a tighter per-IP ceiling than the general API traffic below.
    options.AddPolicy("upload", httpContext => RateLimitPartition.GetFixedWindowLimiter(
        partitionKey: httpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown",
        factory: _ => new FixedWindowRateLimiterOptions
        {
            Window = TimeSpan.FromMinutes(1),
            PermitLimit = 10,
            QueueLimit = 0
        }));

    // Asset downloads are anonymous (no auth/account-level throttle backs them up) and each
    // hit is a disk read + full file transfer, so they get their own ceiling between the
    // tight "upload" policy and the generic global one below.
    options.AddPolicy("download", httpContext => RateLimitPartition.GetFixedWindowLimiter(
        partitionKey: httpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown",
        factory: _ => new FixedWindowRateLimiterOptions
        {
            Window = TimeSpan.FromMinutes(1),
            PermitLimit = 40,
            QueueLimit = 0
        }));

    // Playback: one play is a token fetch plus a handful of range requests (more when the
    // listener seeks), so this sits above "download". Keyed by IP because the stream requests
    // themselves carry no Authorization header.
    options.AddPolicy("stream", httpContext => RateLimitPartition.GetFixedWindowLimiter(
        partitionKey: httpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown",
        factory: _ => new FixedWindowRateLimiterOptions
        {
            Window = TimeSpan.FromMinutes(1),
            PermitLimit = 120,
            QueueLimit = 0
        }));

    // Every other endpoint (comments, ratings, collaboration requests, search/list browsing,
    // downloads) previously had no rate limiting at all - this is a general-purpose backstop
    // against scraping/spam/storage-exhaustion abuse, well above normal interactive usage.
    //
    // Partitioned by user id when the caller is authenticated, falling back to IP only for
    // anonymous traffic. Mobile carriers put thousands of subscribers behind a handful of
    // NAT addresses, so a purely IP-keyed bucket would have app users throttling each other
    // off a shared carrier IP - which looks exactly like the app being broken. Requires
    // UseRateLimiter to run after UseAuthentication (see the pipeline below), otherwise
    // context.User is not populated yet and every request falls back to the IP branch.
    options.GlobalLimiter = PartitionedRateLimiter.Create<HttpContext, string>(httpContext =>
    {
        var userId = httpContext.User.FindFirstValue(ClaimTypes.NameIdentifier);

        return string.IsNullOrEmpty(userId)
            ? RateLimitPartition.GetFixedWindowLimiter(
                partitionKey: $"ip:{httpContext.Connection.RemoteIpAddress}",
                factory: _ => new FixedWindowRateLimiterOptions
                {
                    Window = TimeSpan.FromMinutes(1),
                    PermitLimit = 120,
                    QueueLimit = 0
                })
            : RateLimitPartition.GetFixedWindowLimiter(
                partitionKey: $"user:{userId}",
                factory: _ => new FixedWindowRateLimiterOptions
                {
                    Window = TimeSpan.FromMinutes(1),
                    PermitLimit = 240,
                    QueueLimit = 0
                });
    });
});

builder.Services.AddProblemDetails();

// Bare AddHealthChecks() always reports healthy regardless of actual DB connectivity,
// defeating the point of wiring it to a load balancer/orchestrator readiness probe.
builder.Services.AddHealthChecks()
    .AddDbContextCheck<ApplicationDbContext>();

builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(options =>
{
    options.AddSecurityDefinition("Bearer", new OpenApiSecurityScheme
    {
        Name = "Authorization",
        Type = SecuritySchemeType.ApiKey,
        Scheme = "Bearer",
        BearerFormat = "JWT",
        In = ParameterLocation.Header,
        Description = "Enter 'Bearer {your JWT token}'"
    });

    options.AddSecurityRequirement(new OpenApiSecurityRequirement
    {
        {
            new OpenApiSecurityScheme
            {
                Reference = new OpenApiReference
                {
                    Type = ReferenceType.SecurityScheme,
                    Id = "Bearer"
                }
            },
            Array.Empty<string>()
        }
    });
});

// Gives in-flight requests, the Hangfire server, and open SignalR connections time to drain
// on SIGTERM/rolling-restart instead of being cut off at the framework's 5-second default.
builder.Services.Configure<HostOptions>(options =>
{
    options.ShutdownTimeout = TimeSpan.FromSeconds(30);
});

var app = builder.Build();

// Every instance running this unconditionally would race to apply migrations concurrently
// in a multi-instance deployment. Defaults to on for local/dev convenience; for Production,
// either run migrations as a separate one-off deploy step and leave this config key unset
// (false), or explicitly opt back in via RunMigrationsOnStartup=true if you're confident
// only one instance will ever start at a time during a deploy.
var runMigrationsOnStartup = builder.Configuration.GetValue("RunMigrationsOnStartup", !app.Environment.IsProduction());
if (runMigrationsOnStartup)
{
    using var scope = app.Services.CreateScope();
    await scope.ServiceProvider.GetRequiredService<ApplicationDbContext>().Database.MigrateAsync();
}

// Moderator access is granted here and nowhere else. There is deliberately no endpoint that
// hands out the Admin role, so compromising an account can't be escalated into the ability
// to take other people's content down; changing who moderates means changing Admin:Emails
// and restarting. Removing an address does not revoke the role - do that deliberately if
// you ever need to.
var adminEmails = builder.Configuration.GetSection("Admin:Emails").Get<string[]>() ?? [];
if (adminEmails.Length > 0)
{
    using var scope = app.Services.CreateScope();
    var roleManager = scope.ServiceProvider.GetRequiredService<RoleManager<IdentityRole>>();
    var userManager = scope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();
    var seedLogger = scope.ServiceProvider.GetRequiredService<ILogger<Program>>();

    if (!await roleManager.RoleExistsAsync(AppRoles.Admin))
    {
        await roleManager.CreateAsync(new IdentityRole(AppRoles.Admin));
    }

    for (var index = 0; index < adminEmails.Length; index++)
    {
        var adminUser = await userManager.FindByEmailAsync(adminEmails[index]);
        if (adminUser is null)
        {
            // Expected the first time: the address is listed before that person registers.
            // Logged by position rather than address to keep email addresses out of the logs.
            seedLogger.LogWarning(
                "Admin:Emails:{Index} has no account yet. Register it, then restart.",
                index);
            continue;
        }

        if (!await userManager.IsInRoleAsync(adminUser, AppRoles.Admin))
        {
            await userManager.AddToRoleAsync(adminUser, AppRoles.Admin);
            seedLogger.LogInformation("Granted the {Role} role to {UserId}.", AppRoles.Admin, adminUser.Id);
        }
    }
}
else if (app.Environment.IsProduction())
{
    using var startupLoggerFactory = LoggerFactory.Create(b => b.AddConsole());
    startupLoggerFactory.CreateLogger("Startup").LogWarning(
        "No Admin:Emails configured, so nobody can review content reports. App store policy " +
        "requires reports to be acted on - set Admin__Emails__0 to a moderator's address.");
}

// Development convenience: a ready-made account so you don't have to register every time the
// database is reset. Guarded to Development, and the guard is the whole point - the password
// is deliberately below the 8-character minimum the app enforces everywhere else, so this
// must never run against a real database. Log in with test@test.com / test (the login form
// requires an email-shaped address, so it's test@test.com, not bare "test").
if (app.Environment.IsDevelopment())
{
    using var scope = app.Services.CreateScope();
    var userManager = scope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();
    var seedLogger = scope.ServiceProvider.GetRequiredService<ILogger<Program>>();

    const string testEmail = "test@test.com";
    if (await userManager.FindByEmailAsync(testEmail) is null)
    {
        var testUser = new ApplicationUser
        {
            UserName = testEmail,
            Email = testEmail,
            EmailConfirmed = true,
            DisplayName = "test",
        };

        // PasswordHasher runs no length/complexity validation, unlike CreateAsync(user,
        // password) - which is exactly why this can set a 4-character password that the
        // normal registration path would reject.
        testUser.PasswordHash = userManager.PasswordHasher.HashPassword(testUser, "test");

        var created = await userManager.CreateAsync(testUser);
        if (created.Succeeded)
        {
            seedLogger.LogInformation("Seeded the development account.");
        }
        else
        {
            seedLogger.LogWarning("Could not seed the development account: {Errors}",
                string.Join("; ", created.Errors.Select(e => e.Description)));
        }
    }
}

// Configure the HTTP request pipeline.

// Must run before UseHsts/UseHttpsRedirection (and before rate limiting, which partitions by
// RemoteIpAddress) so the app sees the real client IP/scheme once it's behind the
// TLS-terminating reverse proxy that every real deployment expects.
app.UseForwardedHeaders();

if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}
else
{
    app.UseHsts();
}

// Catches unhandled exceptions so internal details (stack traces, SQL errors, file paths)
// never reach the client; the full exception is still logged server-side.
app.UseExceptionHandler(exceptionApp =>
{
    exceptionApp.Run(async context =>
    {
        var exception = context.Features.Get<Microsoft.AspNetCore.Diagnostics.IExceptionHandlerPathFeature>()?.Error;
        if (exception is not null)
        {
            context.RequestServices.GetRequiredService<ILogger<Program>>()
                .LogError(exception, "Unhandled exception on {Path}", context.Request.Path);
        }

        context.Response.StatusCode = StatusCodes.Status500InternalServerError;
        await Results.Problem(statusCode: StatusCodes.Status500InternalServerError).ExecuteAsync(context);
    });
});

// Equivalent of the frontend's helmet() config - the API has no helmet-style middleware,
// so these were entirely missing. Applied to every response, including API JSON responses,
// since browsers consult them regardless of content type (e.g. a stored-XSS file serve).
app.Use(async (context, next) =>
{
    context.Response.Headers["X-Content-Type-Options"] = "nosniff";
    context.Response.Headers["X-Frame-Options"] = "DENY";
    context.Response.Headers["Referrer-Policy"] = "no-referrer";
    context.Response.Headers["Permissions-Policy"] = "geolocation=(), camera=(), microphone=()";

    if (context.Request.Path.StartsWithSegments("/api"))
    {
        // Responses carry per-user data; shared caches and the browser cache must not keep them.
        context.Response.Headers.CacheControl = "no-store";
    }

    // The API never serves HTML outside the Development-only Swagger UI, so nothing it returns
    // should be able to run script or be framed, even a mislabeled file.
    if (!app.Environment.IsDevelopment())
    {
        context.Response.Headers.ContentSecurityPolicy = "default-src 'none'; frame-ancestors 'none'";
    }

    await next();
});

// Skipped in Development because the `https` launch profile listens on both 7116 and 5031,
// which makes this 307-redirect every plain-HTTP request to the HTTPS port. A native client
// has no dev proxy to hide that: the redirect kills CORS preflights (browsers don't follow
// redirects on those) and points phones at a self-signed certificate they won't trust.
// Production is unaffected: it terminates TLS at the reverse proxy and relies on
// UseForwardedHeaders above.
if (!app.Environment.IsDevelopment())
{
    app.UseHttpsRedirection();
}

app.UseCors("Frontend");

app.MapHealthChecks("/health");

// Runs before authentication/authorization so the XSRF-TOKEN cookie is seeded
// (and mutating requests are validated) even when the request is unauthenticated,
// e.g. on register/login where no access_token cookie exists yet. Placing this
// after UseAuthorization() would let [Authorize] endpoints like /auth/me short-circuit
// with 401 before ever reaching this middleware, so the cookie never gets set.
app.Use(async (context, next) =>
{
    // CSRF is a cookie-ambient-authority problem: it only exists because a browser attaches
    // the auth cookie to a cross-site request automatically. A client that authenticates by
    // explicitly setting an Authorization: Bearer header (the Expo app) can't be tricked into
    // doing so from another origin, so the token dance is pure friction there - and the
    // SignalR JS client, which never sends the X-XSRF-TOKEN header, would otherwise get a 403
    // on its negotiate POST and never establish a connection at all.
    if (context.Request.Headers.Authorization.ToString()
            .StartsWith("Bearer ", StringComparison.OrdinalIgnoreCase))
    {
        await next();
        return;
    }

    var antiforgery = context.RequestServices.GetRequiredService<IAntiforgery>();

    // This middleware calls ValidateRequestAsync directly instead of going through MVC's
    // filter pipeline, so [IgnoreAntiforgeryToken] (e.g. on register/login, which have no
    // session yet to protect) has to be honored manually via endpoint metadata.
    // [IgnoreAntiforgeryToken] is the MVC-era attribute, which does NOT implement the
    // newer Microsoft.AspNetCore.Antiforgery.IAntiforgeryMetadata interface (that's for the
    // separate minimal-API antiforgery middleware) - GetMetadata<IAntiforgeryMetadata>()
    // silently always returns null, so this has to check for the attribute itself instead.
    var requiresValidation = context.GetEndpoint()?.Metadata.GetMetadata<Microsoft.AspNetCore.Mvc.IgnoreAntiforgeryTokenAttribute>() is null;

    if (requiresValidation &&
        (HttpMethods.IsPost(context.Request.Method) ||
        HttpMethods.IsPut(context.Request.Method) ||
        HttpMethods.IsDelete(context.Request.Method) ||
        HttpMethods.IsPatch(context.Request.Method)))
    {
        try
        {
            await antiforgery.ValidateRequestAsync(context);
        }
        catch (AntiforgeryValidationException)
        {
            context.RequestServices.GetRequiredService<ILogger<Program>>().LogWarning(
                "CSRF validation failed on {Method} {Path} from {RemoteIp}",
                context.Request.Method, context.Request.Path, context.Connection.RemoteIpAddress);
            context.Response.StatusCode = StatusCodes.Status403Forbidden;
            await context.Response.WriteAsync("CSRF token validation failed.");
            return;
        }
    }

    // Issue (or refresh) the readable XSRF-TOKEN cookie that a cookie-authenticated browser
    // client attaches to mutating requests via the X-XSRF-TOKEN header. The current clients
    // (the Expo app and its web build) authenticate with a bearer token instead, so they
    // bypass this; it stays wired up as the stronger option if a browser client ever needs
    // the HttpOnly-cookie flow again.
    var tokens = antiforgery.GetAndStoreTokens(context);
    context.Response.Cookies.Append(CookieNames.XsrfToken, tokens.RequestToken!, new CookieOptions
    {
        HttpOnly = false,
        SameSite = SameSiteMode.Strict,
        Secure = !app.Environment.IsDevelopment(),
        Domain = string.IsNullOrWhiteSpace(cookieSettings.Domain) ? null : cookieSettings.Domain
    });

    await next();
});

// Records every denied request in one place, including the Forbid() calls in controllers.
// Sits after the CSRF middleware (which logs its own rejections) and before authentication,
// so by the time the response comes back here context.User is already populated.
app.Use(async (context, next) =>
{
    await next();

    var status = context.Response.StatusCode;
    if (status is StatusCodes.Status401Unauthorized or StatusCodes.Status403Forbidden)
    {
        // 401 is routine (an expired access token before the client refreshes it); 403 means a
        // signed-in user reached for something that isn't theirs.
        var level = status == StatusCodes.Status403Forbidden ? LogLevel.Warning : LogLevel.Information;
        context.RequestServices.GetRequiredService<ILogger<Program>>().Log(level,
            "Access denied ({StatusCode}) on {Method} {Path} for user {UserId} from {RemoteIp}",
            status, context.Request.Method, context.Request.Path,
            context.User.FindFirstValue(ClaimTypes.NameIdentifier), context.Connection.RemoteIpAddress);
    }
});

app.UseAuthentication();

// Deliberately after UseAuthentication: the global limiter partitions authenticated traffic
// by user id rather than IP (see AddRateLimiter above), which only works once context.User
// is populated. Everything it protects still sits behind it - MapControllers is below - and
// JWT validation is cheap enough to run for requests that are about to be throttled.
app.UseRateLimiter();

app.UseAuthorization();

// Mapped after UseAuthentication/UseAuthorization (not alongside Swagger above) so
// context.User is populated by the time AuthenticatedDashboardAuthorizationFilter runs -
// defense-in-depth requiring a logged-in user, in case IsDevelopment() is ever misconfigured
// in a real deployment. There's no admin role system yet, so this can't be tightened further.
if (app.Environment.IsDevelopment())
{
    app.UseHangfireDashboard(options: new DashboardOptions
    {
        Authorization = [new AuthenticatedDashboardAuthorizationFilter()]
    });
}

app.MapControllers();
app.MapHub<UploadStatusHub>("/hubs/upload-status");

// Uses the DI-resolved manager rather than the static RecurringJob.AddOrUpdate API - the
// static API relies on the process-global JobStorage.Current, which isn't reliably set by
// the time this runs under WebApplicationFactory in integration tests (each test spins up
// its own host in the same process). Resolving through the container sidesteps that.
using (var jobScope = app.Services.CreateScope())
{
    jobScope.ServiceProvider.GetRequiredService<IRecurringJobManager>().AddOrUpdate<AssetScanService>(
        "recover-stuck-scans",
        s => s.RecoverStuckScansAsync(),
        "*/10 * * * *");
}

app.Run();

// Exposes the implicit top-level Program class to WebApplicationFactory<Program> in the
// integration test project, which otherwise can't reference an internal type from another assembly.
public partial class Program { }
