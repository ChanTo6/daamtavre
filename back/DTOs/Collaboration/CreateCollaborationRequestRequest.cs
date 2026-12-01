using System.ComponentModel.DataAnnotations;

namespace daamtavre.api.DTOs.Collaboration;

public class CreateCollaborationRequestRequest
{
    [MaxLength(1000)]
    public string? Message { get; set; }
}
