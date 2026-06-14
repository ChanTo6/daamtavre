namespace daamtavre.api.DTOs.Profiles;

public class ProfileStatsDto
{
    public int ProjectsOwned { get; set; }
    public int ProjectsPublished { get; set; }
    public int CollaborationsCount { get; set; }
    public int ForksReceived { get; set; }
    public double? AverageRatingReceived { get; set; }
}
