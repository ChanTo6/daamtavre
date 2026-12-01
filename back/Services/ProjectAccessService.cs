using daamtavre.api.Data;
using daamtavre.api.Models;
using daamtavre.api.Models.Enums;
using Microsoft.EntityFrameworkCore;

namespace daamtavre.api.Services;

public class ProjectAccessService : IProjectAccessService
{
    private readonly ApplicationDbContext _context;

    public ProjectAccessService(ApplicationDbContext context)
    {
        _context = context;
    }

    public async Task<bool> CanViewAsync(MusicProject project, string? userId)
    {
        if (project.IsPublished)
        {
            return true;
        }

        if (userId is null)
        {
            return false;
        }

        return await IsContributorAsync(project, userId);
    }

    public async Task<bool> IsContributorAsync(MusicProject project, string userId)
    {
        if (project.OwnerId == userId)
        {
            return true;
        }

        return await _context.CollaborationRequests.AnyAsync(r =>
            r.ProjectId == project.Id && r.RequesterId == userId && r.Status == CollaborationStatus.Accepted);
    }

    public bool IsOwner(MusicProject project, string userId) => project.OwnerId == userId;
}
