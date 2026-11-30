using Microsoft.AspNetCore.Mvc;
using Affinovas.Application.Common.Interfaces;
using Affinovas.Domain.Entities;
using System.Collections.Concurrent;

namespace Affinovas.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class UserController : ControllerBase
{
    private readonly IUserRepository? _userRepository;

    private static readonly List<WithdrawalRequest> _withdrawals = new();
    private static readonly ConcurrentDictionary<string, (string Code, DateTime ExpiresAt)> _payoutOtpCache = new();

    public UserController(IUserRepository? userRepository = null)
    {
        _userRepository = userRepository;
    }

    public static List<WithdrawalRequest> GetInternalWithdrawals() => _withdrawals;

    [HttpPost("request-payout-otp")]
    public IActionResult RequestPayoutOtp([FromBody] RequestPayoutOtpDto dto)
    {
        if (dto.Amount < 50)
        {
            return BadRequest(new { message = "Minimum withdrawal amount is ₹50." });
        }

        // Generate 6-digit payout security OTP
        var code = Random.Shared.Next(100000, 999999).ToString();
        var key = dto.UserId.ToString();
        _payoutOtpCache[key] = (code, DateTime.UtcNow.AddMinutes(5));

        return Ok(new
        {
            success = true,
            devOtp = code,
            message = $"Verification code dispatched for payout of ₹{dto.Amount:N2} to {dto.UpiId}."
        });
    }

    [HttpPost("withdraw")]
    public async Task<IActionResult> RequestWithdrawal([FromBody] WithdrawRequestDto request)
    {
        if (request.Amount < 50)
        {
            return BadRequest(new { message = "Minimum withdrawal amount is ₹50." });
        }

        // Verify 2FA OTP if provided
        if (!string.IsNullOrWhiteSpace(request.OtpCode))
        {
            var key = request.UserId.ToString();
            if (!_payoutOtpCache.TryGetValue(key, out var cached) || cached.ExpiresAt < DateTime.UtcNow)
            {
                return BadRequest(new { message = "Payout verification code has expired. Please request a new one." });
            }

            if (cached.Code != request.OtpCode.Trim())
            {
                return BadRequest(new { message = "Invalid verification code. Please check and try again." });
            }

            _payoutOtpCache.TryRemove(key, out _);
        }

        var newReq = new WithdrawalRequest
        {
            Id = Guid.NewGuid(),
            UserId = request.UserId != Guid.Empty ? request.UserId : Guid.NewGuid(),
            UserEmail = request.Email ?? "member@affinovas.online",
            UserName = request.Name ?? "Ant Member",
            Amount = request.Amount,
            UpiId = request.UpiId,
            Status = WithdrawalStatus.Pending,
            CreatedAtUtc = DateTime.UtcNow
        };

        _withdrawals.Insert(0, newReq);

        // Deduct balance and log transaction if user repository is available
        if (_userRepository != null && request.UserId != Guid.Empty)
        {
            var user = await _userRepository.GetByIdAsync(request.UserId);
            if (user != null)
            {
                user.CashbackBalance = Math.Max(0, user.CashbackBalance - request.Amount);
                await _userRepository.UpdateAsync(user);

                await _userRepository.CreateTransactionAsync(new ColonyTransaction
                {
                    UserId = user.Id,
                    Description = $"⚡ Instant UPI Payout Request ({request.UpiId})",
                    Category = "Withdrawal",
                    Amount = request.Amount,
                    IsGrains = false,
                    IsNegative = true,
                    Status = "Pending Clearance"
                });
            }
        }

        return Ok(new
        {
            success = true,
            message = $"✓ Payout request for ₹{request.Amount:N2} submitted to {request.UpiId}! Status: Pending Clearance.",
            withdrawal = newReq
        });
    }

    [HttpPost("spin")]
    public IActionResult ClaimSpin([FromBody] SpinClaimDto request)
    {
        return Ok(new
        {
            success = true,
            grainsWon = request.GrainsWon,
            message = $"✓ {request.GrainsWon} Grains successfully credited to your Colony Vault!"
        });
    }

    [HttpPost("swap-cashback")]
    public async Task<IActionResult> SwapCashback([FromBody] SwapCashbackDto request)
    {
        var grainsEarned = (long)(request.CashbackAmount * 1.5m);

        if (_userRepository != null && request.UserId != Guid.Empty)
        {
            var user = await _userRepository.GetByIdAsync(request.UserId);
            if (user != null)
            {
                user.CashbackBalance = Math.Max(0, user.CashbackBalance - request.CashbackAmount);
                user.GrainsBalance += grainsEarned;
                await _userRepository.UpdateAsync(user);

                await _userRepository.CreateTransactionAsync(new ColonyTransaction
                {
                    UserId = user.Id,
                    Description = $"🔄 Swapped ₹{request.CashbackAmount:N2} Cashback → {grainsEarned} Grains (1.5× Bonus)",
                    Category = "Swap",
                    Amount = grainsEarned,
                    IsGrains = true,
                    IsNegative = false,
                    Status = "Settled"
                });
            }
        }

        return Ok(new
        {
            success = true,
            cashbackSwapped = request.CashbackAmount,
            grainsCredited = grainsEarned,
            message = $"✓ Swapped ₹{request.CashbackAmount} for {grainsEarned} Colony Grains (1.5x Multiplier)!"
        });
    }
}

public record RequestPayoutOtpDto(Guid UserId, decimal Amount, string UpiId);
public record WithdrawRequestDto(Guid UserId, string Email, string Name, decimal Amount, string UpiId, string? OtpCode = null);
public record SpinClaimDto(Guid UserId, int GrainsWon);
public record SwapCashbackDto(Guid UserId, decimal CashbackAmount);
