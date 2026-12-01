using System.ComponentModel.DataAnnotations;
using daamtavre.api.DTOs.Auth;

namespace daamtavre.api.Tests;

public class AuthDtoValidationTests
{
    private static IList<ValidationResult> Validate(object dto)
    {
        var results = new List<ValidationResult>();
        Validator.TryValidateObject(dto, new ValidationContext(dto), results, validateAllProperties: true);
        return results;
    }

    [Theory]
    [InlineData("short1", false)]
    [InlineData("longenough1", true)]
    public void RegisterRequest_EnforcesMinimumPasswordLength(string password, bool expectedValid)
    {
        var dto = new RegisterRequest { Email = "a@b.com", Password = password, DisplayName = "Alice" };

        var results = Validate(dto);

        Assert.Equal(expectedValid, results.Count == 0);
    }

    [Fact]
    public void RegisterRequest_RequiresValidEmail()
    {
        var dto = new RegisterRequest { Email = "not-an-email", Password = "longenough1", DisplayName = "Alice" };

        var results = Validate(dto);

        Assert.Contains(results, r => r.MemberNames.Contains("Email"));
    }

    [Fact]
    public void LoginRequest_RequiresEmailAndPassword()
    {
        var dto = new LoginRequest { Email = "", Password = "" };

        var results = Validate(dto);

        Assert.Equal(2, results.Count);
    }
}
