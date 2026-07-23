namespace daamtavre.api.Services;

public interface IAccountDeletionService
{
    /// <summary>Erases everything identifying the user and removes the content nobody else
    /// has a stake in. Returns how many projects were hard-deleted, for the audit log.</summary>
    Task<int> DeleteAccountAsync(string userId);
}
