using daamtavre.api.Models.Enums;

namespace daamtavre.api.DTOs.Contributors;

public class ContributorDto
{
    public string UserId { get; set; } = string.Empty;
    public string DisplayName { get; set; } = string.Empty;
    public ContributorRole Role { get; set; }
    public int AssetsUploaded { get; set; }
    public int VersionsCreated { get; set; }
    public int CommentsCount { get; set; }
    public DateTime ContributingSince { get; set; }
}
