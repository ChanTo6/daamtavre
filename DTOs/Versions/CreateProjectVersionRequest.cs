using System.ComponentModel.DataAnnotations;

namespace daamtavre.api.DTOs.Versions;

public class CreateProjectVersionRequest
{
    [Required, MaxLength(150)]
    public string Title { get; set; } = string.Empty;

    public string? Notes { get; set; }

    [Required, MinLength(1)]
    public List<int> AssetIds { get; set; } = new();
}
