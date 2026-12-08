using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using Microsoft.AspNetCore.Mvc;

namespace Affinovas.Api.Controllers;

public abstract class ApiControllerBase : ControllerBase
{
    protected Guid GetCurrentUserId()
    {
        var raw = User.FindFirstValue(ClaimTypes.NameIdentifier)
                  ?? User.FindFirstValue(JwtRegisteredClaimNames.Sub);
        return Guid.TryParse(raw, out var id) ? id : Guid.Empty;
    }

    protected string GetCurrentUserRole()
    {
        return User.FindFirstValue(ClaimTypes.Role) ?? string.Empty;
    }

    protected string GetCurrentUserEmail()
    {
        return User.FindFirstValue(ClaimTypes.Email)
               ?? User.FindFirstValue(JwtRegisteredClaimNames.Email)
               ?? string.Empty;
    }

    protected string GetCurrentUserName()
    {
        return User.FindFirstValue("name")
               ?? User.FindFirstValue(ClaimTypes.GivenName)
               ?? "User";
    }

    protected bool IsOperatorRole()
    {
        var role = GetCurrentUserRole();
        return string.Equals(role, "SuperAdmin", StringComparison.OrdinalIgnoreCase)
            || string.Equals(role, "Admin", StringComparison.OrdinalIgnoreCase)
            || string.Equals(role, "Manager", StringComparison.OrdinalIgnoreCase);
    }
}
