using System.ComponentModel.DataAnnotations;
using daamtavre.api.Models.Enums;

namespace daamtavre.api.DTOs.Moderation;

public class CreateReportRequest
{
    [Required, EnumDataType(typeof(ReportTargetType))]
    public ReportTargetType TargetType { get; set; }

    [Required]
    public int TargetId { get; set; }

    [Required, EnumDataType(typeof(ReportReason))]
    public ReportReason Reason { get; set; }

    [MaxLength(1000)]
    public string? Details { get; set; }
}

public class ContentReportDto
{
    public int Id { get; set; }
    public ReportTargetType TargetType { get; set; }
    public int TargetId { get; set; }
    public string ReporterId { get; set; } = string.Empty;
    public string ReporterDisplayName { get; set; } = string.Empty;
    public ReportReason Reason { get; set; }
    public string? Details { get; set; }
    public ReportStatus Status { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? ReviewedAt { get; set; }
    public string? ResolutionNote { get; set; }

    /// <summary>A snapshot of what was reported, so a moderator can judge it without
    /// chasing the target down - and can still see it after the target is removed.</summary>
    public string? TargetSummary { get; set; }
    public bool TargetExists { get; set; }
}

public class ResolveReportRequest
{
    /// <summary>True to take the content down, false to dismiss the report.</summary>
    [Required]
    public bool Uphold { get; set; }

    [MaxLength(1000)]
    public string? Note { get; set; }
}

public class BlockedUserDto
{
    public string UserId { get; set; } = string.Empty;
    public string DisplayName { get; set; } = string.Empty;
    public DateTime BlockedAt { get; set; }
}
