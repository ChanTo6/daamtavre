using daamtavre.api.DTOs.Projects;

namespace daamtavre.api.DTOs.Versions;

public class ProjectVersionDetailDto : ProjectVersionSummaryDto
{
    public List<ProjectAssetDto> Assets { get; set; } = new();
}
