using daasrule.api.Extensions;
using daasrule.api.Models;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Filters;

namespace daasrule.api.Filters;

/// <summary>Base for checks against the signed-in user's current database row rather than the
/// token's claims, so a change (email confirmed, 2FA turned on) applies to the very next
/// request. Anonymous requests pass through: [Authorize] is what rejects those.</summary>
public abstract class UserRequirementAttribute : Attribute, IAsyncActionFilter
{
    protected abstract string Code { get; }
    protected abstract string Message { get; }
    protected abstract bool IsMet(ApplicationUser user);

    public async Task OnActionExecutionAsync(ActionExecutingContext context, ActionExecutionDelegate next)
    {
        var userId = context.HttpContext.User.GetUserIdOrNull();
        if (userId is null)
        {
            await next();
            return;
        }

        var users = context.HttpContext.RequestServices.GetRequiredService<UserManager<ApplicationUser>>();
        var user = await users.FindByIdAsync(userId);
        if (user is not null && IsMet(user))
        {
            await next();
            return;
        }

        // `code` lets the app show a translated message and the right call to action.
        var problem = new ProblemDetails { Status = StatusCodes.Status403Forbidden, Title = Message };
        problem.Extensions["code"] = Code;
        context.Result = new ObjectResult(problem) { StatusCode = StatusCodes.Status403Forbidden };
    }
}

/// <summary>For actions that put content in front of other people. Stops throwaway accounts
/// registered with someone else's (or a made-up) address from posting.</summary>
[AttributeUsage(AttributeTargets.Class | AttributeTargets.Method)]
public sealed class RequireConfirmedEmailAttribute : UserRequirementAttribute
{
    protected override string Code => "email_not_confirmed";
    protected override string Message => "Confirm your email address first. Check your inbox for the link we sent.";
    protected override bool IsMet(ApplicationUser user) => user.EmailConfirmed;
}

/// <summary>For moderator tools: an account that can take other people's content down is the
/// most valuable one to steal, so a password alone isn't enough.</summary>
[AttributeUsage(AttributeTargets.Class | AttributeTargets.Method)]
public sealed class RequireTwoFactorAttribute : UserRequirementAttribute
{
    protected override string Code => "two_factor_required";
    protected override string Message => "Turn on two-factor authentication to use moderator tools.";
    protected override bool IsMet(ApplicationUser user) => user.TwoFactorEnabled;
}
