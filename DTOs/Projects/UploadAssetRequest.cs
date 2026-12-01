using System.ComponentModel.DataAnnotations;
using daamtavre.api.Models.Enums;

namespace daamtavre.api.DTOs.Projects;

public class UploadAssetRequest
{
    public IFormFile File { get; set; } = default!;

    [EnumDataType(typeof(AssetType))]
    public AssetType AssetType { get; set; }

    [MaxLength(500)]
    public string? Notes { get; set; }
}
