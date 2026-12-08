using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Affinovas.Application.Common.Interfaces;
using Affinovas.Domain.Entities;

namespace Affinovas.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class CashbackController : ApiControllerBase
{
    private readonly IUserRepository _userRepository;
    private readonly IConfiguration _configuration;

    public CashbackController(IUserRepository userRepository, IConfiguration configuration)
    {
        _userRepository = userRepository;
        _configuration = configuration;
    }

    [AllowAnonymous]
    [HttpGet("merchants")]
    public async Task<IActionResult> GetActiveMerchants()
    {
        var merchants = (await _userRepository.GetMerchantsAsync())
            .Where(m => m.IsActive)
            .Select(m => new
            {
                m.Id,
                m.Name,
                m.Category,
                m.CashbackRate,
                m.Logo,
                m.RedirectUrl,
                m.TrackingTimeline,
                m.Exclusions,
                m.IsActive,
                Clicks = m.TotalClicks
            });

        return Ok(merchants);
    }

    [Authorize]
    [HttpPost("merchants/{id}/click")]
    public async Task<IActionResult> TrackMerchantClick(Guid id)
    {
        var userId = GetCurrentUserId();
        if (userId == Guid.Empty) return Unauthorized();

        var merchant = await _userRepository.GetMerchantByIdAsync(id);
        if (merchant == null || !merchant.IsActive)
        {
            return NotFound(new { message = "Merchant offer not found or inactive." });
        }

        await _userRepository.IncrementMerchantClickAsync(id);
        return Ok(new
        {
            success = true,
            redirectUrl = merchant.RedirectUrl,
            clicks = merchant.TotalClicks + 1
        });
    }

    [AllowAnonymous]
    [HttpPost("postback")]
    public async Task<IActionResult> ReceivePostback([FromBody] CashbackPostbackDto dto)
    {
        // Require either authenticated Admin role OR valid configured webhook secret
        var isAdmin = User.Identity?.IsAuthenticated == true &&
                      (User.IsInRole("SuperAdmin") || User.IsInRole("Admin"));

        var expectedSecret = _configuration["CashbackWebhook:Secret"];
        var providedSecret = Request.Headers["X-Affinovas-Webhook-Secret"].FirstOrDefault();
        var hasValidWebhookSecret = !string.IsNullOrWhiteSpace(expectedSecret) &&
                                    string.Equals(expectedSecret, providedSecret, StringComparison.Ordinal);

        if (!isAdmin && !hasValidWebhookSecret)
        {
            return Unauthorized(new { message = "Admin authorization or valid X-Affinovas-Webhook-Secret header is required." });
        }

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

        if (user == null)
        {
            return NotFound(new { message = "Target member not found." });
        }

        var rate = dto.CashbackRate > 0 ? dto.CashbackRate : 8.5m;
        var earnedAmount = Math.Round((dto.OrderAmount * rate) / 100m, 2);

        var postback = new CashbackPostback
        {
            Id = Guid.NewGuid(),
            OrderId = dto.OrderId,
            UserId = user.Id,
            UserEmail = user.Email,
            MerchantName = dto.MerchantName ?? "Partner Merchant",
            OrderAmount = dto.OrderAmount,
            CashbackRate = rate,
            CashbackAmount = earnedAmount,
            Status = dto.Status ?? "Pending",
            ExternalNetwork = dto.ExternalNetwork ?? "Affiliate Partner",
            CreatedAtUtc = DateTime.UtcNow
        };

        await _userRepository.CreatePostbackAsync(postback);

        if (postback.Status.Equals("Settled", StringComparison.OrdinalIgnoreCase) ||
            postback.Status.Equals("Approved", StringComparison.OrdinalIgnoreCase))
        {
            user.CashbackBalance += earnedAmount;
            await _userRepository.UpdateAsync(user);

            await _userRepository.CreateTransactionAsync(new ColonyTransaction
            {
                UserId = user.Id,
                Description = $"Partner Cashback ({postback.MerchantName} Order #{postback.OrderId})",
                Category = "Cashback",
                Amount = earnedAmount,
                IsGrains = false,
                IsNegative = false,
                Status = "Settled",
                ReferenceKey = $"CB_{postback.OrderId}"
            });
        }
        else
        {
            await _userRepository.CreateTransactionAsync(new ColonyTransaction
            {
                UserId = user.Id,
                Description = $"Pending Cashback ({postback.MerchantName} Order #{postback.OrderId})",
                Category = "PendingCashback",
                Amount = earnedAmount,
                IsGrains = false,
                IsNegative = false,
                Status = "Pending",
                ReferenceKey = $"CB_PENDING_{postback.OrderId}"
            });
        }

        return Ok(new
        {
            success = true,
            postbackId = postback.Id,
            message = $"Postback processed for Order #{dto.OrderId}. Cashback: ₹{earnedAmount:N2} ({rate}%)."
        });
    }

    [Authorize]
    [HttpGet("history")]
    public async Task<IActionResult> GetPostbackHistory([FromQuery] Guid? userId)
    {
        var currentUserId = GetCurrentUserId();
        if (currentUserId == Guid.Empty) return Unauthorized();

        var targetId = userId.HasValue && userId.Value != Guid.Empty ? userId.Value : currentUserId;
        if (targetId != currentUserId && !IsOperatorRole())
        {
            return Forbid();
        }

        var list = await _userRepository.GetPostbacksAsync(targetId);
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
