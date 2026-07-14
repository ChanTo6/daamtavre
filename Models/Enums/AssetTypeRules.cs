namespace daamtavre.api.Models.Enums;

/// <summary>Maps asset types to the file formats they accept. Uploads are restricted to two
/// asset types regardless of project type: Lyrics ("Text", document formats) and FullTrack
/// ("Audio", audio formats). Beat and Other remain valid AssetType values for historical/forked
/// data but are no longer offered or accepted for new uploads.</summary>
public static class AssetTypeRules
{
    private static readonly string[] AudioExtensions = [".mp3", ".wav", ".ogg", ".m4a", ".flac"];
    private static readonly string[] DocumentExtensions = [".pdf", ".doc", ".docx", ".txt"];

    private static readonly Dictionary<AssetType, string[]> ExtensionsByAssetType = new()
    {
        [AssetType.Lyrics] = DocumentExtensions,
        [AssetType.Beat] = AudioExtensions,
        [AssetType.FullTrack] = AudioExtensions,
        [AssetType.Other] = DocumentExtensions,
    };

    private static readonly AssetType[] UploadableAssetTypes = [AssetType.Lyrics, AssetType.FullTrack];

    // Documents never legitimately need to be large; audio can, but is still capped well
    // below the 100MB+ files a bad-faith upload could otherwise try to push through.
    private static readonly Dictionary<AssetType, long> MaxFileSizeBytesByAssetType = new()
    {
        [AssetType.Lyrics] = 5_000_000,
        [AssetType.Beat] = 50_000_000,
        [AssetType.FullTrack] = 50_000_000,
        [AssetType.Other] = 5_000_000,
    };

    /// <summary>Total bytes a single user may have stored across all their (non-rejected) uploads.</summary>
    public const long MaxTotalBytesPerUser = 500_000_000;

    public static bool IsAssetTypeAllowed(AssetType assetType) =>
        UploadableAssetTypes.Contains(assetType);

    public static bool IsExtensionAllowed(AssetType assetType, string extension) =>
        ExtensionsByAssetType[assetType].Contains(extension.ToLowerInvariant());

    public static IReadOnlyList<string> GetAllowedExtensions(AssetType assetType) =>
        ExtensionsByAssetType[assetType];

    public static long GetMaxFileSizeBytes(AssetType assetType) =>
        MaxFileSizeBytesByAssetType[assetType];
}
