using System.ComponentModel.DataAnnotations;

namespace daamtavre.api.DTOs.Comments;

public class CreateCommentRequest
{
    [Required, MaxLength(2000)]
    public string Content { get; set; } = string.Empty;

    public int? ParentCommentId { get; set; }
}
