using daamtavre.api.Models;

namespace daamtavre.api.DTOs.Projects;

public static class ProjectMapper
{
    public static MusicProjectSummaryDto ToSummaryDto(MusicProject project) => new()
    {
        Id = project.Id,
        Title = project.Title,
        Description = project.Description,
        Genre = project.Genre,
        ProjectType = project.ProjectType,
        Status = project.Status,
        OwnerId = project.OwnerId,
        OwnerDisplayName = project.Owner?.DisplayName ?? string.Empty,
        CreatedAt = project.CreatedAt,
        UpdatedAt = project.UpdatedAt,
        IsOpenForRemix = project.IsOpenForRemix,
        IsPublished = project.IsPublished,
        PublishedAt = project.PublishedAt,
        AverageRating = project.AverageRating,
        RatingsCount = project.RatingsCount,
        ParentProjectId = project.ParentProjectId,
        ParentProjectTitle = project.ParentProject?.Title,
        DerivationType = project.DerivationType,
        OriginalProjectId = project.OriginalProjectId,
        OriginalAuthorId = project.OriginalAuthorId,
        OriginalAuthorDisplayName = project.OriginalAuthorDisplayName
    };

    public static MusicProjectDetailDto ToDetailDto(MusicProject project) => new()
    {
        Id = project.Id,
        Title = project.Title,
        Description = project.Description,
        Genre = project.Genre,
        ProjectType = project.ProjectType,
        Status = project.Status,
        OwnerId = project.OwnerId,
        OwnerDisplayName = project.Owner?.DisplayName ?? string.Empty,
        CreatedAt = project.CreatedAt,
        UpdatedAt = project.UpdatedAt,
        IsOpenForRemix = project.IsOpenForRemix,
        IsPublished = project.IsPublished,
        PublishedAt = project.PublishedAt,
        AverageRating = project.AverageRating,
        RatingsCount = project.RatingsCount,
        ParentProjectId = project.ParentProjectId,
        ParentProjectTitle = project.ParentProject?.Title,
        DerivationType = project.DerivationType,
        OriginalProjectId = project.OriginalProjectId,
        OriginalAuthorId = project.OriginalAuthorId,
        OriginalAuthorDisplayName = project.OriginalAuthorDisplayName,
        Assets = project.Assets.Select(ToAssetDto).ToList()
    };

    public static ProjectAssetDto ToAssetDto(ProjectAsset asset) => new()
    {
        Id = asset.Id,
        AssetType = asset.AssetType,
        FileName = asset.FileName,
        FilePath = asset.FilePath,
        ContentType = asset.ContentType,
        FileSizeBytes = asset.FileSizeBytes,
        Notes = asset.Notes,
        UploadedById = asset.UploadedById,
        UploadedByDisplayName = asset.UploadedBy?.DisplayName ?? string.Empty,
        UploadedAt = asset.UploadedAt,
        UploadStatus = asset.UploadStatus,
        RejectionReason = asset.RejectionReason
    };
}
