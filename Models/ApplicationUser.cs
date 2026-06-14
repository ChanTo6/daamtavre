using Microsoft.AspNetCore.Identity;

namespace daamtavre.api.Models;

public class ApplicationUser : IdentityUser
{
    public string DisplayName { get; set; } = string.Empty;
    public string? Bio { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public ICollection<MusicProject> MusicProjects { get; set; } = new List<MusicProject>();
    public ICollection<CollaborationRequest> CollaborationRequests { get; set; } = new List<CollaborationRequest>();
    public ICollection<ProjectComment> Comments { get; set; } = new List<ProjectComment>();
}
