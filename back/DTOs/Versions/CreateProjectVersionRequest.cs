using System.ComponentModel.DataAnnotations;

namespace daamtavre.api.DTOs.Versions;

public class CreateProjectVersionRequest
{
    [Required, MaxLength(150)]
    public string Title { get; set; } = string.Empty;

    [MaxLength(1000)]
    public string? Notes { get; set; }

    [Required, MinLength(1), MaxLength(100)]
    public List<int> AssetIds { get; set; } = new();
}
