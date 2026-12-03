using daasrule.api.Models;
using Microsoft.AspNetCore.Identity;

namespace daasrule.api.Services;

/// <summary>The account emails that carry a one-time link: password reset and email
/// confirmation.</summary>
public class AccountEmailService
{
    private readonly UserManager<ApplicationUser> _userManager;
    private readonly IEmailSender _emailSender;
    private readonly IConfiguration _configuration;
    private readonly ILogger<AccountEmailService> _logger;

    public AccountEmailService(
        UserManager<ApplicationUser> userManager,
        IEmailSender emailSender,
        IConfiguration configuration,
        ILogger<AccountEmailService> logger)
    {
        _userManager = userManager;
        _emailSender = emailSender;
        _configuration = configuration;
        _logger = logger;
    }

    public async Task SendPasswordResetAsync(ApplicationUser user)
    {
        var token = await _userManager.GeneratePasswordResetTokenAsync(user);
        var link = BuildLink("PasswordReset:UrlTemplate", ("{token}", token), ("{email}", user.Email!));

        await _emailSender.SendAsync(
            user.Email!,
            "Reset your Daasrule password",
            $"""
             Someone asked to reset the password for this Daasrule account.

             Open this link to choose a new one:
             {link}

             The link expires in 3 hours. If this wasn't you, nothing has changed and you
             can ignore this message.
             """);
    }

    public async Task SendEmailConfirmationAsync(ApplicationUser user)
    {
        var token = await _userManager.GenerateEmailConfirmationTokenAsync(user);
        var link = BuildLink("EmailConfirmation:UrlTemplate", ("{userId}", user.Id), ("{token}", token));

        await _emailSender.SendAsync(
            user.Email!,
            "Confirm your Daasrule email address",
            $"""
             Welcome to Daasrule.

             Open this link to confirm that this email address is yours:
             {link}

             The link expires in 3 hours; you can ask for a new one from the app. If you didn't
             create a Daasrule account, ignore this message.
             """);
    }

    /// <summary>
    /// The link must be an https:// URL, never a custom scheme like daasrule://. Custom schemes
    /// are not exclusive on Android: any installed app may register the same one, so a
    /// malicious app could harvest these tokens straight out of a user's inbox. An https link
    /// can only be claimed by an app that proves it owns the domain (Android App Links / iOS
    /// Universal Links), and falls back to the browser rather than to an attacker.
    /// </summary>
    private string BuildLink(string templateSetting, params (string Placeholder, string Value)[] values)
    {
        var template = _configuration[templateSetting];

        if (string.IsNullOrWhiteSpace(template))
        {
            // Development only: production refuses to start without the template.
            return $"(no {templateSetting} configured) " + string.Join(" ", values.Select(v => $"{v.Placeholder}={v.Value}"));
        }

        if (!template.StartsWith("https://", StringComparison.OrdinalIgnoreCase))
        {
            // Refusing to send is the safe failure: an email nobody receives is a support
            // ticket, whereas one delivered over a hijackable scheme is a breach.
            _logger.LogError("{Setting} must be an https:// URL. No email was sent.", templateSetting);
            throw new InvalidOperationException($"{templateSetting} must be an https:// URL.");
        }

        foreach (var (placeholder, value) in values)
        {
            template = template.Replace(placeholder, Uri.EscapeDataString(value));
        }
        return template;
    }
}
