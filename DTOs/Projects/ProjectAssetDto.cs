using daamtavre.api.Models.Enums;

namespace daamtavre.api.DTOs.Projects;

public class ProjectAssetDto
{
    public int Id { get; set; }
    public AssetType AssetType { get; set; }
    public string FileName { get; set; } = string.Empty;
    public string FilePath { get; set; } = string.Empty;
    public string ContentType { get; set; } = string.Empty;
    public long FileSizeBytes { get; set; }
    public string? Notes { get; set; }
    public string UploadedById { get; set; } = string.Empty;
    public string UploadedByDisplayName { get; set; } = string.Empty;
    public DateTime UploadedAt { get; set; }
    public AssetUploadStatus UploadStatus { get; set; }
    public string? RejectionReason { get; set; }
}
