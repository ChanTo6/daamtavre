using daamtavre.api.Models.Enums;

namespace daamtavre.api.DTOs.Projects;

public class MyUploadDto
{
    public int Id { get; set; }
    public int ProjectId { get; set; }
    public string ProjectTitle { get; set; } = string.Empty;
    public AssetType AssetType { get; set; }
    public string FileName { get; set; } = string.Empty;
    public long FileSizeBytes { get; set; }
    public AssetUploadStatus UploadStatus { get; set; }
    public string? RejectionReason { get; set; }
    public DateTime UploadedAt { get; set; }
}
