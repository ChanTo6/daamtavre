namespace daamtavre.api.DTOs.Versions;

public class ProjectVersionSummaryDto
{
    public int Id { get; set; }
    public int ProjectId { get; set; }
    public int VersionNumber { get; set; }
    public string Title { get; set; } = string.Empty;
    public string? Notes { get; set; }
    public string CreatedById { get; set; } = string.Empty;
    public string CreatedByDisplayName { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; }
    public int AssetCount { get; set; }
}
