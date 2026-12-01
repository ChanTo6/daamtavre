namespace daamtavre.api.Models;

public class ProjectComment
{
    public int Id { get; set; }

    public int ProjectId { get; set; }
    public MusicProject? Project { get; set; }

    public string AuthorId { get; set; } = string.Empty;
    public ApplicationUser? Author { get; set; }

    public string Content { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public int? ParentCommentId { get; set; }
    public ProjectComment? ParentComment { get; set; }
    public ICollection<ProjectComment> Replies { get; set; } = new List<ProjectComment>();
}
