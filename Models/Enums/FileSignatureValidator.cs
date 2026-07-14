namespace daamtavre.api.Models.Enums;

/// <summary>Sniffs the first bytes of an uploaded file against known magic numbers for its
/// claimed extension. The extension/content-type checks in AssetTypeRules trust whatever the
/// client sends; this catches a renamed file (e.g. an HTML/SVG payload renamed to ".mp3") that
/// would otherwise be stored and later served back with its attacker-chosen Content-Type.
/// ".txt" has no reliable magic number, so it intentionally always passes - this only narrows
/// the binary formats.</summary>
public static class FileSignatureValidator
{
    private static readonly Dictionary<string, Func<byte[], bool>> SignaturesByExtension = new()
    {
        [".mp3"] = bytes => bytes.Length >= 3 &&
            ((bytes[0] == 0x49 && bytes[1] == 0x44 && bytes[2] == 0x33) || // "ID3"
             (bytes[0] == 0xFF && (bytes[1] & 0xE0) == 0xE0)),             // MPEG frame sync
        [".wav"] = bytes => bytes.Length >= 4 && bytes[0] == 'R' && bytes[1] == 'I' && bytes[2] == 'F' && bytes[3] == 'F',
        [".flac"] = bytes => bytes.Length >= 4 && bytes[0] == 'f' && bytes[1] == 'L' && bytes[2] == 'a' && bytes[3] == 'C',
        [".ogg"] = bytes => bytes.Length >= 4 && bytes[0] == 'O' && bytes[1] == 'g' && bytes[2] == 'g' && bytes[3] == 'S',
        [".m4a"] = bytes => bytes.Length >= 8 && bytes[4] == 'f' && bytes[5] == 't' && bytes[6] == 'y' && bytes[7] == 'p',
        [".pdf"] = bytes => bytes.Length >= 4 && bytes[0] == '%' && bytes[1] == 'P' && bytes[2] == 'D' && bytes[3] == 'F',
        [".docx"] = bytes => bytes.Length >= 4 && bytes[0] == 0x50 && bytes[1] == 0x4B && bytes[2] == 0x03 && bytes[3] == 0x04, // zip/OOXML
        [".doc"] = bytes => bytes.Length >= 8 && bytes[0] == 0xD0 && bytes[1] == 0xCF && bytes[2] == 0x11 && bytes[3] == 0xE0, // OLE2 CFB
    };

    public static bool MatchesExtension(Stream stream, string extension)
    {
        if (!SignaturesByExtension.TryGetValue(extension.ToLowerInvariant(), out var matches))
        {
            return true;
        }

        var header = new byte[16];
        var originalPosition = stream.Position;
        try
        {
            stream.Position = 0;
            var read = stream.Read(header, 0, header.Length);
            return matches(header[..read]);
        }
        finally
        {
            stream.Position = originalPosition;
        }
    }
}
