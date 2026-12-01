using daamtavre.api.Models.Enums;

namespace daamtavre.api.DTOs.Projects;

public class MusicProjectSummaryDto
{
    public int Id { get; set; }
    public string Title { get; set; } = string.Empty;
    public string? Description { get; set; }
    public string? Genre { get; set; }
    public ProjectType ProjectType { get; set; }
    public ProjectStatus Status { get; set; }
    public string OwnerId { get; set; } = string.Empty;
    public string OwnerDisplayName { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }

    public bool IsOpenForRemix { get; set; }

    public bool IsPublished { get; set; }
    public DateTime? PublishedAt { get; set; }
    public double AverageRating { get; set; }
    public int RatingsCount { get; set; }

    public int? ParentProjectId { get; set; }
    public string? ParentProjectTitle { get; set; }
    public DerivationType? DerivationType { get; set; }

    public int? OriginalProjectId { get; set; }
    public string? OriginalAuthorId { get; set; }
    public string? OriginalAuthorDisplayName { get; set; }
}
