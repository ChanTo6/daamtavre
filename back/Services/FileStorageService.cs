namespace daasrule.api.Services;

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

    // Windows file systems ignore case; Linux ones (the production container) do not, so a
    // case-insensitive prefix check there could accept a sibling such as "/app/uploads-x".
    private static readonly StringComparison PathComparison =
        OperatingSystem.IsWindows() ? StringComparison.OrdinalIgnoreCase : StringComparison.Ordinal;

    public string GetFullPath(string relativePath)
    {
        var rootFullPath = Path.TrimEndingDirectorySeparator(Path.GetFullPath(_rootPath));

        // Stored paths always use '/', but on Linux a '\' is an ordinary file-name character,
        // so "..\..\x" would otherwise slip past the traversal check as one odd file name
        // instead of being rejected. Treat both as separators on every platform.
        var normalized = relativePath.Replace('\\', '/');
        var resolvedPath = Path.GetFullPath(Path.Combine(rootFullPath, normalized));

        if (!resolvedPath.StartsWith(rootFullPath + Path.DirectorySeparatorChar, PathComparison) &&
            !string.Equals(resolvedPath, rootFullPath, PathComparison))
        {
            throw new UnauthorizedAccessException("Resolved file path escapes the storage root.");
        }

        return resolvedPath;
    }

    public void DeleteFile(string relativePath)
    {
        var fullPath = GetFullPath(relativePath);
        if (File.Exists(fullPath))
        {
            File.Delete(fullPath);
        }
    }
}
