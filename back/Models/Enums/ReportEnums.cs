namespace daamtavre.api.Models.Enums;

public enum ReportTargetType
{
    Project,
    Comment,
}

public enum ReportReason
{
    Spam,
    Harassment,
    HateSpeech,
    SexualContent,
    Violence,
    /// <summary>The most likely one on a music-collaboration platform: someone uploading a
    /// track they don't hold the rights to.</summary>
    Copyright,
    Other,
}

public enum ReportStatus
{
    Pending,
    /// <summary>Reviewed and the content was removed or taken down.</summary>
    Actioned,
    /// <summary>Reviewed and found not to breach anything.</summary>
    Dismissed,
}
