using daamtavre.api.Models.Enums;

namespace daamtavre.api.Models;

public class ProjectAsset
{
    public int Id { get; set; }

    public int ProjectId { get; set; }
    public MusicProject? Project { get; set; }

    public AssetType AssetType { get; set; }
    public string FileName { get; set; } = string.Empty;
    public string FilePath { get; set; } = string.Empty;
    public string ContentType { get; set; } = string.Empty;
    public long FileSizeBytes { get; set; }
    public string? Notes { get; set; }

    public string UploadedById { get; set; } = string.Empty;
    public ApplicationUser? UploadedBy { get; set; }

    public DateTime UploadedAt { get; set; } = DateTime.UtcNow;

    /// <summary>Lifecycle state of the background virus scan. Existing rows created before this
    /// feature shipped are backfilled to Approved since they were never scanned but are already in use.</summary>
    public AssetUploadStatus UploadStatus { get; set; } = AssetUploadStatus.Approved;
    public string? RejectionReason { get; set; }

    // The version this asset was tagged into, if any (null = not yet part of a version).
    public int? ProjectVersionId { get; set; }
    public ProjectVersion? ProjectVersion { get; set; }
}
