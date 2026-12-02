using System.ComponentModel.DataAnnotations;

namespace daasrule.api.DTOs.Collaboration;

public class CreateCollaborationRequestRequest
{
    [MaxLength(1000)]
    public string? Message { get; set; }
}
