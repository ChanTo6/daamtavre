using daamtavre.api.Data;
using daamtavre.api.DTOs.Contributors;
using daamtavre.api.Models;
using daamtavre.api.Models.Enums;
using Microsoft.EntityFrameworkCore;

namespace daamtavre.api.Services;

public class ProjectContributorsService : IProjectContributorsService
{
    private readonly ApplicationDbContext _context;

    public ProjectContributorsService(ApplicationDbContext context)
    {
        _context = context;
    }

    public async Task<List<ContributorDto>> GetContributorsAsync(MusicProject project)
    {
        var id = project.Id;

        var acceptedCollaborators = await _context.CollaborationRequests
            .Include(r => r.Requester)
            .Where(r => r.ProjectId == id && r.Status == CollaborationStatus.Accepted)
            .ToListAsync();

        var contributors = new List<ContributorDto>
        {
            new()
            {
                UserId = project.OwnerId,
                DisplayName = project.Owner?.DisplayName ?? string.Empty,
                Role = ContributorRole.Owner,
                ContributingSince = project.CreatedAt
            }
        };

        contributors.AddRange(acceptedCollaborators.Select(r => new ContributorDto
        {
            UserId = r.RequesterId,
            DisplayName = r.Requester?.DisplayName ?? string.Empty,
            Role = ContributorRole.Collaborator,
            ContributingSince = r.RespondedAt ?? r.CreatedAt
        }));

        var assetCounts = await _context.ProjectAssets
            .Where(a => a.ProjectId == id)
            .GroupBy(a => a.UploadedById)
            .Select(g => new { UserId = g.Key, Count = g.Count() })
            .ToDictionaryAsync(g => g.UserId, g => g.Count);

        var versionCounts = await _context.ProjectVersions
            .Where(v => v.ProjectId == id)
            .GroupBy(v => v.CreatedById)
            .Select(g => new { UserId = g.Key, Count = g.Count() })
            .ToDictionaryAsync(g => g.UserId, g => g.Count);

        var commentCounts = await _context.ProjectComments
            .Where(c => c.ProjectId == id)
            .GroupBy(c => c.AuthorId)
            .Select(g => new { UserId = g.Key, Count = g.Count() })
            .ToDictionaryAsync(g => g.UserId, g => g.Count);

        foreach (var contributor in contributors)
        {
            contributor.AssetsUploaded = assetCounts.GetValueOrDefault(contributor.UserId);
            contributor.VersionsCreated = versionCounts.GetValueOrDefault(contributor.UserId);
            contributor.CommentsCount = commentCounts.GetValueOrDefault(contributor.UserId);
        }

        return contributors.OrderBy(c => c.Role).ThenBy(c => c.ContributingSince).ToList();
    }
}
