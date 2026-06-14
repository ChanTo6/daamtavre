using daamtavre.api.Models.Enums;

namespace daamtavre.api.Models;

public class MusicProject
{
    public int Id { get; set; }
    public string Title { get; set; } = string.Empty;
    public string? Description { get; set; }
    public string? Genre { get; set; }
    public ProjectType ProjectType { get; set; }
    public ProjectStatus Status { get; set; } = ProjectStatus.Open;

    public string OwnerId { get; set; } = string.Empty;
    public ApplicationUser? Owner { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;

    /// <summary>Marks this project as available in the Open Projects section for others to fork/continue.</summary>
    public bool IsOpenForRemix { get; set; }

    /// <summary>Drafts (IsPublished = false) are only visible to the owner and accepted collaborators.</summary>
    public bool IsPublished { get; set; }
    public DateTime? PublishedAt { get; set; }

    public double AverageRating { get; set; }
    public int RatingsCount { get; set; }

    // Direct parent this project was forked from, if any.
    public int? ParentProjectId { get; set; }
    public MusicProject? ParentProject { get; set; }
    public ICollection<MusicProject> Derivatives { get; set; } = new List<MusicProject>();

    public DerivationType? DerivationType { get; set; }

    // Denormalized root-of-the-chain attribution, snapshotted at fork time so credit survives even if intermediate projects are deleted.
    public int? OriginalProjectId { get; set; }
    public string? OriginalAuthorId { get; set; }
    public string? OriginalAuthorDisplayName { get; set; }

    public ICollection<ProjectAsset> Assets { get; set; } = new List<ProjectAsset>();
    public ICollection<CollaborationRequest> CollaborationRequests { get; set; } = new List<CollaborationRequest>();
    public ICollection<ProjectComment> Comments { get; set; } = new List<ProjectComment>();
    public ICollection<ProjectVersion> Versions { get; set; } = new List<ProjectVersion>();
}
