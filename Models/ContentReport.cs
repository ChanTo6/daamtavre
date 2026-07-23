using daamtavre.api.Models.Enums;

namespace daamtavre.api.Models;

/// <summary>A user's report of objectionable content. Google Play and the App Store both
/// require an in-app reporting path for user-generated content, and require that reports
/// are actually acted on - see AdminController for the operator side.</summary>
public class ContentReport
{
    public int Id { get; set; }

    public ReportTargetType TargetType { get; set; }

    /// <summary>Id of the reported project or comment. Not a foreign key: the target may be
    /// removed while the report is still being reviewed, and the report should survive that
    /// as a record of what happened.</summary>
    public int TargetId { get; set; }

    public string ReporterId { get; set; } = string.Empty;
    public ApplicationUser? Reporter { get; set; }

    public ReportReason Reason { get; set; }
    public string? Details { get; set; }

    public ReportStatus Status { get; set; } = ReportStatus.Pending;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public DateTime? ReviewedAt { get; set; }
    public string? ReviewedById { get; set; }
    public ApplicationUser? ReviewedBy { get; set; }

    /// <summary>What the moderator did, for the audit trail.</summary>
    public string? ResolutionNote { get; set; }
}
