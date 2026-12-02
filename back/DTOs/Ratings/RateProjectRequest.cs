using System.ComponentModel.DataAnnotations;

namespace daasrule.api.DTOs.Ratings;

public class RateProjectRequest
{
    [Range(1, 5)]
    public int Score { get; set; }
}
