using daamtavre.api.DTOs.Contributors;

namespace daamtavre.api.Services;

public interface IProjectContributorsService
{
    /// <summary>Builds the owner + accepted-collaborators contributor list for a project,
    /// along with each contributor's asset/version/comment counts. Caller is responsible for
    /// having already verified the project exists and is visible to the caller.</summary>
    Task<List<ContributorDto>> GetContributorsAsync(daamtavre.api.Models.MusicProject project);
}
