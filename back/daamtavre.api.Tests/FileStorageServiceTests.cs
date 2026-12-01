using daamtavre.api.Services;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Hosting;

namespace daamtavre.api.Tests;

/// <summary>GetFullPath is the only thing standing between a stored relative FilePath (which
/// ultimately flows from user-controlled upload filenames and asset records) and the disk -
/// if its containment check regresses, a crafted relative path could read/delete files outside
/// the configured storage root (path traversal). Each test gets its own temp root directory
/// so they don't interfere with each other or leave files behind.</summary>
public class FileStorageServiceTests : IDisposable
{
    private readonly string _rootPath;
    private readonly FileStorageService _service;

    public FileStorageServiceTests()
    {
        _rootPath = Path.Combine(Path.GetTempPath(), "daamtavre-tests-" + Guid.NewGuid());
        Directory.CreateDirectory(_rootPath);

        var configuration = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["FileStorage:RootPath"] = _rootPath,
            })
            .Build();

        var environment = new FakeHostEnvironment { ContentRootPath = Path.GetTempPath() };

        _service = new FileStorageService(configuration, environment);
    }

    public void Dispose()
    {
        if (Directory.Exists(_rootPath))
        {
            Directory.Delete(_rootPath, recursive: true);
        }
    }

    [Fact]
    public void GetFullPath_WithSimpleRelativePath_ResolvesUnderRoot()
    {
        var result = _service.GetFullPath("projects/1/song.mp3");

        Assert.StartsWith(Path.GetFullPath(_rootPath), result, StringComparison.OrdinalIgnoreCase);
        Assert.EndsWith(Path.Combine("projects", "1", "song.mp3"), result);
    }

    [Theory]
    [InlineData("../../../etc/passwd")]
    [InlineData("..\\..\\Windows\\System32\\config\\SAM")]
    [InlineData("projects/../../outside.txt")]
    [InlineData("../outside.txt")]
    public void GetFullPath_WithPathTraversalSegments_ThrowsUnauthorizedAccessException(string maliciousRelativePath)
    {
        Assert.Throws<UnauthorizedAccessException>(() => _service.GetFullPath(maliciousRelativePath));
    }

    [Fact]
    public void GetFullPath_WithRootItself_DoesNotThrow()
    {
        var result = _service.GetFullPath(".");

        Assert.Equal(Path.GetFullPath(_rootPath), result);
    }

    [Fact]
    public void GetFullPath_WithAbsolutePathOutsideRoot_ThrowsUnauthorizedAccessException()
    {
        var outsideAbsolutePath = Path.Combine(Path.GetTempPath(), "some-other-dir", "file.txt");

        Assert.Throws<UnauthorizedAccessException>(() => _service.GetFullPath(outsideAbsolutePath));
    }

    private sealed class FakeHostEnvironment : IHostEnvironment
    {
        public string EnvironmentName { get; set; } = "Testing";
        public string ApplicationName { get; set; } = "daamtavre.api.Tests";
        public string ContentRootPath { get; set; } = string.Empty;
        public Microsoft.Extensions.FileProviders.IFileProvider ContentRootFileProvider { get; set; } = null!;
    }
}
