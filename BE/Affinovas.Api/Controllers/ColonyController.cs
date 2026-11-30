using Microsoft.AspNetCore.Mvc;
using Affinovas.Application.Common.Interfaces;
using Affinovas.Domain.Entities;

namespace Affinovas.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class ColonyController : ControllerBase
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
    public async Task<IActionResult> GetMatrixStatus([FromQuery] Guid userId)
    {
        if (userId == Guid.Empty)
        {
            return BadRequest(new { message = "Valid UserId is required." });
        }

        var status = await _colonyMatrixService.GetMatrixStatusAsync(userId);
        return Ok(status);
    }

    [HttpGet("tree")]
    public async Task<IActionResult> GetDownlineTree([FromQuery] Guid userId)
    {
        if (userId == Guid.Empty)
        {
            return BadRequest(new { message = "Valid UserId is required." });
        }

        var tree = await _colonyMatrixService.GetDownlineTreeAsync(userId);
        return Ok(tree);
    }

    [HttpGet("transactions")]
    public async Task<IActionResult> GetTransactions([FromQuery] Guid userId)
    {
        if (userId == Guid.Empty)
        {
            return BadRequest(new { message = "Valid UserId is required." });
        }

        var txs = await _userRepository.GetTransactionsAsync(userId);
        return Ok(txs.Select(t => new
        {
            t.Id,
            Date = t.CreatedAtUtc.ToString("dd MMM yyyy, hh:mm tt"),
            Desc = t.Description,
            Cat = t.Category,
            Amount = t.IsGrains ? $"{(t.IsNegative ? "-" : "+")}{t.Amount:N0} Grains 🌾" : $"{(t.IsNegative ? "-" : "+")}₹{t.Amount:N2}",
            t.IsGrains,
            t.IsNegative,
            t.Status
        }));
    }
}
