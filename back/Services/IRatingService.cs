using daasrule.api.Models;

namespace daasrule.api.Services;

public interface IRatingService
{
    /// <summary>Recomputes and persists the project's AverageRating/RatingsCount from its
    /// current ProjectRatings rows.</summary>
    Task RecalculateRatingAsync(MusicProject project);
}
