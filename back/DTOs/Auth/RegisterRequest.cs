using System.ComponentModel.DataAnnotations;

namespace daasrule.api.DTOs.Auth;

public class RegisterRequest
{
    [Required, EmailAddress]
    public string Email { get; set; } = string.Empty;

    [Required, MinLength(8)]
    public string Password { get; set; } = string.Empty;

    [Required, MaxLength(100)]
    public string DisplayName { get; set; } = string.Empty;

    /// <summary>The user ticked "I am at least AccountRules.MinimumAge years old".</summary>
    [Range(typeof(bool), "true", "true", ErrorMessage = "You must confirm that you meet the minimum age to use Daasrule.")]
    public bool ConfirmsMinimumAge { get; set; }
}
