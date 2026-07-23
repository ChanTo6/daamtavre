namespace daamtavre.api.Services;

/// <summary>Development stand-in for SMTP: writes the message to the log so a password-reset
/// link can be copied out of the console. Production refuses to start with this registered
/// (see Program.cs) - reset links must never be only in a server log.</summary>
public class LoggingEmailSender : IEmailSender
{
    private readonly ILogger<LoggingEmailSender> _logger;

    public LoggingEmailSender(ILogger<LoggingEmailSender> logger)
    {
        _logger = logger;
    }

    public Task SendAsync(
        string toEmail,
        string subject,
        string body,
        CancellationToken cancellationToken = default)
    {
        _logger.LogWarning(
            "Smtp:Host is not configured, so no email was sent. To: {To}\nSubject: {Subject}\n{Body}",
            toEmail, subject, body);
        return Task.CompletedTask;
    }
}
