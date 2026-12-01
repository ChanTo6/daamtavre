using daamtavre.api.Models;

namespace daamtavre.api.Services;

public interface IRatingService
{
    /// <summary>Recomputes and persists the project's AverageRating/RatingsCount from its
    /// current ProjectRatings rows.</summary>
    Task RecalculateRatingAsync(MusicProject project);
}
