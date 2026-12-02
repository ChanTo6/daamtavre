using daasrule.api.DTOs.Projects;

namespace daasrule.api.DTOs.Versions;

public class ProjectVersionDetailDto : ProjectVersionSummaryDto
{
    public List<ProjectAssetDto> Assets { get; set; } = new();
}
