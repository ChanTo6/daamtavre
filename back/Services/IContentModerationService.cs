namespace daamtavre.api.Services;

public interface IContentModerationService
{
    /// <summary>User ids the given user has blocked, used to filter them out of comment
    /// threads. Returns an empty set for anonymous callers.</summary>
    Task<HashSet<string>> GetBlockedUserIdsAsync(string? userId);
}
