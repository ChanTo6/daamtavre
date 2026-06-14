using daamtavre.api.Models.Enums;

namespace daamtavre.api.DTOs.Projects;

public class UploadAssetRequest
{
    public IFormFile File { get; set; } = default!;
    public AssetType AssetType { get; set; }
    public string? Notes { get; set; }
}
