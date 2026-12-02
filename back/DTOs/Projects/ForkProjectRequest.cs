using System.ComponentModel.DataAnnotations;
using daasrule.api.Models.Enums;

namespace daasrule.api.DTOs.Projects;

public class ForkProjectRequest
{
    [Required, MaxLength(150)]
    public string Title { get; set; } = string.Empty;

    [MaxLength(5000)]
    public string? Description { get; set; }

    [Required, EnumDataType(typeof(DerivationType))]
    public DerivationType DerivationType { get; set; }
}
