using System.ComponentModel.DataAnnotations;
using daamtavre.api.Models.Enums;

namespace daamtavre.api.DTOs.Projects;

public class UpdateMusicProjectRequest
{
    [Required, MaxLength(150)]
    public string Title { get; set; } = string.Empty;

    [MaxLength(5000)]
    public string? Description { get; set; }

    [MaxLength(50)]
    public string? Genre { get; set; }

    [Required, EnumDataType(typeof(ProjectType))]
    public ProjectType ProjectType { get; set; }

    [Required, EnumDataType(typeof(ProjectStatus))]
    public ProjectStatus Status { get; set; }

    public bool IsOpenForRemix { get; set; }
}
