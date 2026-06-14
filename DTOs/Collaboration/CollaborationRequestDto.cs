using daamtavre.api.Models.Enums;

namespace daamtavre.api.DTOs.Collaboration;

public class CollaborationRequestDto
{
    public int Id { get; set; }
    public int ProjectId { get; set; }
    public string RequesterId { get; set; } = string.Empty;
    public string RequesterDisplayName { get; set; } = string.Empty;
    public string? Message { get; set; }
    public CollaborationStatus Status { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? RespondedAt { get; set; }
}
