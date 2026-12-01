using System.Net;
using System.Net.Mail;

namespace daamtavre.api.Services;

/// <summary>Used when Smtp:Host is configured. Production refuses to start without it (see
/// Program.cs) - password reset that silently sends nothing is worse than no reset at all,
/// because the user waits for an email that will never arrive.</summary>
public class SmtpEmailSender : IEmailSender
{
    private readonly IConfiguration _configuration;
    private readonly ILogger<SmtpEmailSender> _logger;

    public SmtpEmailSender(IConfiguration configuration, ILogger<SmtpEmailSender> logger)
    {
        _configuration = configuration;
        _logger = logger;
    }

    public async Task SendAsync(
        string toEmail,
        string subject,
        string body,
        CancellationToken cancellationToken = default)
    {
        var host = _configuration["Smtp:Host"]!;
        var port = int.TryParse(_configuration["Smtp:Port"], out var parsed) ? parsed : 587;
        var from = _configuration["Smtp:From"] ?? "no-reply@daamtavre.local";

        using var client = new SmtpClient(host, port)
        {
            EnableSsl = !bool.TryParse(_configuration["Smtp:DisableSsl"], out var disable) || !disable,
        };

        var userName = _configuration["Smtp:UserName"];
        if (!string.IsNullOrWhiteSpace(userName))
        {
            client.Credentials = new NetworkCredential(userName, _configuration["Smtp:Password"]);
        }

        using var message = new MailMessage(from, toEmail, subject, body) { IsBodyHtml = false };

        try
        {
            await client.SendMailAsync(message, cancellationToken);
        }
        catch (Exception ex)
        {
            // Logged rather than rethrown: the caller must not reveal whether an address
            // exists or whether delivery worked, or it becomes an account-enumeration oracle.
            _logger.LogError(ex, "Failed to send '{Subject}' email.", subject);
        }
    }
}
