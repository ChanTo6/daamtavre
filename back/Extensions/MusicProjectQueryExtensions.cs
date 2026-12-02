using daasrule.api.Models;

namespace daasrule.api.Extensions;

public static class MusicProjectQueryExtensions
{
    // PostgreSQL compares text case-sensitively (SQL Server didn't), and "Rock" and "rock" are
    // still the same genre.
    public static IQueryable<MusicProject> WhereGenre(this IQueryable<MusicProject> query, string? genre)
    {
        if (string.IsNullOrWhiteSpace(genre))
        {
            return query;
        }

        var normalized = genre.Trim().ToLowerInvariant();
        return query.Where(p => p.Genre != null && p.Genre.ToLower() == normalized);
    }
}
