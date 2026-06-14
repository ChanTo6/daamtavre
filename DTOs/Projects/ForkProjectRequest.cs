using System.ComponentModel.DataAnnotations;
using daamtavre.api.Models.Enums;

namespace daamtavre.api.DTOs.Projects;

public class ForkProjectRequest
{
    [Required, MaxLength(150)]
    public string Title { get; set; } = string.Empty;

    public string? Description { get; set; }

    [Required]
    public DerivationType DerivationType { get; set; }
}
