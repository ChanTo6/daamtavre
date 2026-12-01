using System.ComponentModel.DataAnnotations;

namespace daamtavre.api.DTOs.Profiles;

public class UpdateProfileRequest
{
    [Required]
    [MaxLength(100)]
    public string DisplayName { get; set; } = string.Empty;

    [MaxLength(1000)]
    public string? Bio { get; set; }
}
