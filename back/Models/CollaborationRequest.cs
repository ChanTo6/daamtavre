using daamtavre.api.Models.Enums;

namespace daamtavre.api.Models;

public class CollaborationRequest
{
    public int Id { get; set; }

    public int ProjectId { get; set; }
    public MusicProject? Project { get; set; }

    public string RequesterId { get; set; } = string.Empty;
    public ApplicationUser? Requester { get; set; }

    public string? Message { get; set; }
    public CollaborationStatus Status { get; set; } = CollaborationStatus.Pending;

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime? RespondedAt { get; set; }
}
