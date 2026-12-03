using Microsoft.AspNetCore.Identity;

namespace daasrule.api.Models;

public class ApplicationUser : IdentityUser
{
    public string DisplayName { get; set; } = string.Empty;
    public string? Bio { get; set; }

    /// <summary>When the user confirmed at registration that they meet the minimum age
    /// (AccountRules.MinimumAge). Kept as the record that they were asked.</summary>
    public DateTime? AgeConfirmedAt { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    /// <summary>Set when the user deletes their own account. The row survives because five
    /// relationships (assets, comments, versions, ratings, collaboration requests) are
    /// Restrict - and, more importantly, because hard-deleting it would take collaborators'
    /// shared work with it. Everything identifying the person is erased instead; see
    /// AccountController.DeleteMe.</summary>
    public bool IsDeleted { get; set; }
    public DateTime? DeletedAt { get; set; }

    public ICollection<MusicProject> MusicProjects { get; set; } = new List<MusicProject>();
    public ICollection<CollaborationRequest> CollaborationRequests { get; set; } = new List<CollaborationRequest>();
    public ICollection<ProjectComment> Comments { get; set; } = new List<ProjectComment>();
}
