namespace daamtavre.api.Services;

public interface IFileStorageService
{
    Task<(string FilePath, long FileSizeBytes)> SaveFileAsync(IFormFile file, string subfolder);
    string GetFullPath(string relativePath);
    void DeleteFile(string relativePath);
}
