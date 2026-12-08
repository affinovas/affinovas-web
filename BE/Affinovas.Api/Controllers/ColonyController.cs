using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Affinovas.Application.Common.Interfaces;

namespace Affinovas.Api.Controllers;

[Authorize]
[ApiController]
[Route("api/[controller]")]
public class ColonyController : ApiControllerBase
{
    private readonly IColonyMatrixService _colonyMatrixService;
    private readonly IUserRepository _userRepository;

    public ColonyController(
        IColonyMatrixService colonyMatrixService,
        IUserRepository userRepository)
    {
        _colonyMatrixService = colonyMatrixService;
        _userRepository = userRepository;
    }

    [HttpGet("matrix-status")]
    public async Task<IActionResult> GetMatrixStatus([FromQuery] Guid? userId)
    {
        var currentUserId = GetCurrentUserId();
        if (currentUserId == Guid.Empty) return Unauthorized();

        var targetId = userId.HasValue && userId.Value != Guid.Empty ? userId.Value : currentUserId;
        if (targetId != currentUserId && !IsOperatorRole())
        {
            return Forbid();
        }

        var status = await _colonyMatrixService.GetMatrixStatusAsync(targetId);
        return Ok(status);
    }

    [HttpGet("tree")]
    public async Task<IActionResult> GetDownlineTree([FromQuery] Guid? userId)
    {
        var currentUserId = GetCurrentUserId();
        if (currentUserId == Guid.Empty) return Unauthorized();

        var targetId = userId.HasValue && userId.Value != Guid.Empty ? userId.Value : currentUserId;
        if (targetId != currentUserId && !IsOperatorRole())
        {
            return Forbid();
        }

        var tree = await _colonyMatrixService.GetDownlineTreeAsync(targetId);
        return Ok(tree);
    }

    [HttpGet("transactions")]
    public async Task<IActionResult> GetTransactions([FromQuery] Guid? userId)
    {
        var currentUserId = GetCurrentUserId();
        if (currentUserId == Guid.Empty) return Unauthorized();

        var targetId = userId.HasValue && userId.Value != Guid.Empty ? userId.Value : currentUserId;
        if (targetId != currentUserId && !IsOperatorRole())
        {
            return Forbid();
        }

        var txs = await _userRepository.GetTransactionsAsync(targetId);
        return Ok(txs.Select(t => new
        {
            t.Id,
            Date = t.CreatedAtUtc.ToString("dd MMM yyyy, hh:mm tt"),
            CreatedAtUtc = t.CreatedAtUtc,
            Desc = t.Description,
            Cat = t.Category,
            RawAmount = t.Amount,
            Amount = t.IsGrains
                ? $"{(t.IsNegative ? "-" : "+")}{t.Amount:N0} Grains"
                : $"{(t.IsNegative ? "-" : "+")}₹{t.Amount:N2}",
            t.IsGrains,
            t.IsNegative,
            t.Status,
            t.ReferenceKey
        }));
    }
}
