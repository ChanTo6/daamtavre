using daasrule.api.Models;

namespace daasrule.api.DTOs.Comments;

public static class CommentMapper
{
    public static CommentDto ToDto(ProjectComment comment) => new()
    {
        Id = comment.Id,
        ProjectId = comment.ProjectId,
        AuthorId = comment.AuthorId,
        AuthorDisplayName = comment.Author?.DisplayName ?? string.Empty,
        Content = comment.Content,
        CreatedAt = comment.CreatedAt,
        ParentCommentId = comment.ParentCommentId
    };
}
