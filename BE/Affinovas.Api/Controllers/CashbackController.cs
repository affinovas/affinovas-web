using Microsoft.AspNetCore.Mvc;
using Affinovas.Application.Common.Interfaces;
using Affinovas.Domain.Entities;

namespace Affinovas.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class CashbackController : ControllerBase
{
    private readonly IUserRepository _userRepository;

    public CashbackController(IUserRepository userRepository)
    {
        _userRepository = userRepository;
    }

    [HttpPost("postback")]
    public async Task<IActionResult> ReceivePostback([FromBody] CashbackPostbackDto dto)
    {
        if (string.IsNullOrWhiteSpace(dto.OrderId) || dto.OrderAmount <= 0)
        {
            return BadRequest(new { message = "Invalid postback payload." });
        }

        User? user = null;
        if (dto.UserId.HasValue && dto.UserId.Value != Guid.Empty)
        {
            user = await _userRepository.GetByIdAsync(dto.UserId.Value);
        }
        else if (!string.IsNullOrWhiteSpace(dto.UserEmail))
        {
            user = await _userRepository.GetByEmailAsync(dto.UserEmail);
        }

        var rate = dto.CashbackRate > 0 ? dto.CashbackRate : 8.5m;
        var earnedAmount = Math.Round((dto.OrderAmount * rate) / 100m, 2);

        var postback = new CashbackPostback
        {
            Id = Guid.NewGuid(),
            OrderId = dto.OrderId,
            UserId = user?.Id ?? Guid.Empty,
            UserEmail = user?.Email ?? dto.UserEmail ?? "guest@affinovas.online",
            MerchantName = dto.MerchantName ?? "Partner Merchant",
            OrderAmount = dto.OrderAmount,
            CashbackRate = rate,
            CashbackAmount = earnedAmount,
            Status = dto.Status ?? "Pending",
            ExternalNetwork = dto.ExternalNetwork ?? "CueLinks/Amazon",
            CreatedAtUtc = DateTime.UtcNow
        };

        await _userRepository.CreatePostbackAsync(postback);

        if (user != null)
        {
            // If settled directly, credit user's Cashback balance
            if (postback.Status.Equals("Settled", StringComparison.OrdinalIgnoreCase) ||
                postback.Status.Equals("Approved", StringComparison.OrdinalIgnoreCase))
            {
                user.CashbackBalance += earnedAmount;
                await _userRepository.UpdateAsync(user);

                await _userRepository.CreateTransactionAsync(new ColonyTransaction
                {
                    UserId = user.Id,
                    Description = $"💸 Partner Cashback ({postback.MerchantName} Order #{postback.OrderId})",
                    Category = "Cashback",
                    Amount = earnedAmount,
                    IsGrains = false,
                    IsNegative = false,
                    Status = "Settled"
                });
            }
        }

        return Ok(new
        {
            success = true,
            postbackId = postback.Id,
            message = $"✓ Postback processed for Order #{dto.OrderId}. Cashback: ₹{earnedAmount:N2} ({rate}% rate)."
        });
    }

    [HttpGet("history")]
    public async Task<IActionResult> GetPostbackHistory([FromQuery] Guid userId)
    {
        if (userId == Guid.Empty) return BadRequest(new { message = "UserId required." });
        var list = await _userRepository.GetPostbacksAsync(userId);
        return Ok(list);
    }
}

public record CashbackPostbackDto(
    string OrderId,
    Guid? UserId,
    string? UserEmail,
    string? MerchantName,
    decimal OrderAmount,
    decimal CashbackRate,
    string? Status,
    string? ExternalNetwork
);
