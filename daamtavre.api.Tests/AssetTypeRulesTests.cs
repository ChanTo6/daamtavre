using daamtavre.api.Models.Enums;

namespace daamtavre.api.Tests;

public class AssetTypeRulesTests
{
    [Theory]
    [InlineData(".mp3", "audio/mpeg")]
    [InlineData(".MP3", "audio/mpeg")]
    [InlineData(".pdf", "application/pdf")]
    [InlineData(".txt", "text/plain; charset=utf-8")]
    public void GetContentType_UsesTheServerSideMapping(string extension, string expected)
    {
        Assert.Equal(expected, AssetTypeRules.GetContentType(extension));
    }

    [Theory]
    [InlineData(".html")]
    [InlineData(".svg")]
    [InlineData("")]
    public void GetContentType_FallsBackToADownloadOnlyTypeForAnythingElse(string extension)
    {
        Assert.Equal("application/octet-stream", AssetTypeRules.GetContentType(extension));
    }
}
