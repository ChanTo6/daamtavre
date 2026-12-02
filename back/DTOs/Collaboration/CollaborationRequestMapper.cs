using daasrule.api.Models;

namespace daasrule.api.DTOs.Collaboration;

public static class CollaborationRequestMapper
{
    public static CollaborationRequestDto ToDto(CollaborationRequest request) => new()
    {
        Id = request.Id,
        ProjectId = request.ProjectId,
        RequesterId = request.RequesterId,
        RequesterDisplayName = request.Requester?.DisplayName ?? string.Empty,
        Message = request.Message,
        Status = request.Status,
        CreatedAt = request.CreatedAt,
        RespondedAt = request.RespondedAt
    };
}
