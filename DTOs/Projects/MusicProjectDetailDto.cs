namespace daamtavre.api.DTOs.Projects;

public class MusicProjectDetailDto : MusicProjectSummaryDto
{
    public List<ProjectAssetDto> Assets { get; set; } = new();
}
