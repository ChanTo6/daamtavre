namespace daamtavre.api.Services;

public class FileStorageService : IFileStorageService
{
    private readonly string _rootPath;

    public FileStorageService(IConfiguration configuration, IHostEnvironment environment)
    {
        var configuredPath = configuration["FileStorage:RootPath"] ?? "Uploads";
        _rootPath = Path.IsPathRooted(configuredPath)
            ? configuredPath
            : Path.Combine(environment.ContentRootPath, configuredPath);
    }

    public async Task<(string FilePath, long FileSizeBytes)> SaveFileAsync(IFormFile file, string subfolder)
    {
        var targetDirectory = Path.Combine(_rootPath, subfolder);
        Directory.CreateDirectory(targetDirectory);

        var safeFileName = $"{Guid.NewGuid()}{Path.GetExtension(file.FileName)}";
        var fullPath = Path.Combine(targetDirectory, safeFileName);

        await using var stream = new FileStream(fullPath, FileMode.Create);
        await file.CopyToAsync(stream);

        var relativePath = Path.Combine(subfolder, safeFileName).Replace('\\', '/');
        return (relativePath, file.Length);
    }

    public string GetFullPath(string relativePath) => Path.Combine(_rootPath, relativePath);
}
