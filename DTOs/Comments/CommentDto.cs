namespace daamtavre.api.DTOs.Comments;

public class CommentDto
{
    public int Id { get; set; }
    public int ProjectId { get; set; }
    public string AuthorId { get; set; } = string.Empty;
    public string AuthorDisplayName { get; set; } = string.Empty;
    public string Content { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; }
    public int? ParentCommentId { get; set; }
    public List<CommentDto> Replies { get; set; } = new();

    /// <summary>True when the reader has blocked the author, in which case Content and
    /// AuthorDisplayName are placeholders. Lets the client say "you blocked this person"
    /// rather than render a comment that just looks oddly empty.</summary>
    public bool IsFromBlockedUser { get; set; }
}
