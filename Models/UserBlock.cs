namespace daamtavre.api.Models;

/// <summary>One user choosing not to see another. Required by Play's UGC policy alongside
/// reporting: reporting is for content the platform should act on, blocking is for people
/// one user simply doesn't want to interact with, and the second must not depend on the
/// first being upheld.</summary>
public class UserBlock
{
    public int Id { get; set; }

    public string BlockerId { get; set; } = string.Empty;
    public ApplicationUser? Blocker { get; set; }

    public string BlockedId { get; set; } = string.Empty;
    public ApplicationUser? Blocked { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
