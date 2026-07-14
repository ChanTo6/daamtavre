using daamtavre.api.DTOs.Projects;
using daamtavre.api.Models;

namespace daamtavre.api.DTOs.Versions;

public static class ProjectVersionMapper
{
    public static ProjectVersionSummaryDto ToSummaryDto(ProjectVersion version) => new()
    {
        Id = version.Id,
        ProjectId = version.ProjectId,
        VersionNumber = version.VersionNumber,
        Title = version.Title,
        Notes = version.Notes,
        CreatedById = version.CreatedById,
        CreatedByDisplayName = version.CreatedBy?.DisplayName ?? string.Empty,
        CreatedAt = version.CreatedAt,
        AssetCount = version.Assets.Count
    };

    public static ProjectVersionDetailDto ToDetailDto(ProjectVersion version, ICollection<ProjectAsset>? assets = null) => new()
    {
        Id = version.Id,
        ProjectId = version.ProjectId,
        VersionNumber = version.VersionNumber,
        Title = version.Title,
        Notes = version.Notes,
        CreatedById = version.CreatedById,
        CreatedByDisplayName = version.CreatedBy?.DisplayName ?? string.Empty,
        CreatedAt = version.CreatedAt,
        AssetCount = (assets ?? version.Assets).Count,
        Assets = (assets ?? version.Assets).Select(ProjectMapper.ToAssetDto).ToList()
    };
}
