namespace daamtavre.api.DTOs.Ratings;

public class ProjectRatingSummaryDto
{
    public double AverageRating { get; set; }
    public int RatingsCount { get; set; }
    public int? MyScore { get; set; }
}
