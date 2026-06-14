namespace daamtavre.api.Models;

public class ProjectVersion
{
    public int Id { get; set; }

    public int ProjectId { get; set; }
    public MusicProject? Project { get; set; }

    public int VersionNumber { get; set; }
    public string Title { get; set; } = string.Empty;
    public string? Notes { get; set; }

    public string CreatedById { get; set; } = string.Empty;
    public ApplicationUser? CreatedBy { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public ICollection<ProjectAsset> Assets { get; set; } = new List<ProjectAsset>();
}
