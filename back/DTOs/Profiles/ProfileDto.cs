using daamtavre.api.DTOs.Projects;

namespace daamtavre.api.DTOs.Profiles;

public class ProfileDto
{
    public string UserId { get; set; } = string.Empty;
    public string DisplayName { get; set; } = string.Empty;
    public string? Bio { get; set; }
    public DateTime MemberSince { get; set; }
    public ProfileStatsDto Stats { get; set; } = new();
    public List<MusicProjectSummaryDto> Projects { get; set; } = new();
    public List<MusicProjectSummaryDto> Collaborations { get; set; } = new();
}
