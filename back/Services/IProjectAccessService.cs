using daamtavre.api.Models;

namespace daamtavre.api.Services;

public interface IProjectAccessService
{
    /// <summary>True if the given user (or an anonymous caller, if userId is null) may view this project.</summary>
    Task<bool> CanViewAsync(MusicProject project, string? userId);

    /// <summary>True if the given user is the owner or an accepted collaborator on this project.</summary>
    Task<bool> IsContributorAsync(MusicProject project, string userId);

    /// <summary>True if the given user is the owner of this project.</summary>
    bool IsOwner(MusicProject project, string userId);
}
