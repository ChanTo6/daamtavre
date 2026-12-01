namespace daamtavre.api.DTOs.Collaboration;

public class PendingCollaborationSummaryDto
{
    public int ProjectId { get; set; }
    public string ProjectTitle { get; set; } = string.Empty;
    public int PendingCount { get; set; }
}
