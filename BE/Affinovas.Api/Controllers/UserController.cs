using System.Collections.Concurrent;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Affinovas.Application.Common.Interfaces;
using Affinovas.Domain.Entities;

namespace Affinovas.Api.Controllers;

[Authorize]
[ApiController]
[Route("api/[controller]")]
public class UserController : ApiControllerBase
{
    private readonly IUserRepository _userRepository;
    private readonly IPasswordHasher _passwordHasher;
    private readonly ISystemCapabilitiesService _capabilities;

    private static readonly ConcurrentDictionary<string, (string Code, DateTime ExpiresAt)> _payoutOtpCache = new();

    public UserController(
        IUserRepository userRepository,
        IPasswordHasher passwordHasher,
        ISystemCapabilitiesService capabilities)
    {
        _userRepository = userRepository;
        _passwordHasher = passwordHasher;
        _capabilities = capabilities;
    }

    [HttpGet("wallet")]
    public async Task<IActionResult> GetWallet()
    {
        var userId = GetCurrentUserId();
        if (userId == Guid.Empty) return Unauthorized();

        var user = await _userRepository.GetByIdAsync(userId);
        if (user == null) return NotFound(new { message = "Member account not found." });

        var settings = await _userRepository.GetColonySettingsAsync();
        var pendingCashback = await _userRepository.GetPendingCashbackTotalAsync(userId);
        var withdrawals = (await _userRepository.GetWithdrawalsAsync(userId)).ToList();
        var transactions = (await _userRepository.GetTransactionsAsync(userId)).ToList();
        var postbacks = (await _userRepository.GetPostbacksAsync(userId)).ToList();

        return Ok(new
        {
            cashbackBalance = user.CashbackBalance,
            pendingCashbackBalance = pendingCashback,
            grainsBalance = user.GrainsBalance,
            upiId = user.UpiId,
            minimumWithdrawalInr = settings.MinimumWithdrawalInr,
            cashbackToGrainMultiplier = settings.CashbackToGrainMultiplier,
            grainToInrRatio = settings.GrainToInrRatio,
            withdrawals = withdrawals.Select(w => MapWithdrawalDto(w)),
            transactions = transactions.Select(t => new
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
            }),
            postbacks
        });
    }

    [HttpPost("request-payout-otp")]
    public async Task<IActionResult> RequestPayoutOtp([FromBody] RequestPayoutOtpDto dto)
    {
        var userId = GetCurrentUserId();
        if (userId == Guid.Empty) return Unauthorized();

        if (dto.UserId != Guid.Empty && dto.UserId != userId && !IsOperatorRole())
        {
            return Forbid();
        }

        var caps = _capabilities.GetCapabilities();
        if (!caps.SmsDeliveryConfigured)
        {
            return StatusCode(503, new
            {
                code = "SMS_NOT_CONFIGURED",
                smsDeliveryConfigured = false,
                missingConfig = caps.MissingSmsConfig,
                message = "SMS payout OTP is disabled because no SMS gateway is configured. Verify with your account password instead."
            });
        }

        var settings = await _userRepository.GetColonySettingsAsync();
        if (dto.Amount < settings.MinimumWithdrawalInr)
        {
            return BadRequest(new { message = $"Minimum withdrawal amount is ₹{settings.MinimumWithdrawalInr:N0}." });
        }

        var code = Random.Shared.Next(100000, 999999).ToString();
        _payoutOtpCache[userId.ToString()] = (code, DateTime.UtcNow.AddMinutes(5));

        return Ok(new
        {
            success = true,
            message = $"Verification code sent for payout of ₹{dto.Amount:N2} to {dto.UpiId}."
        });
    }

    [HttpPost("withdraw")]
    public async Task<IActionResult> RequestWithdrawal([FromBody] WithdrawRequestDto request)
    {
        var userId = GetCurrentUserId();
        if (userId == Guid.Empty) return Unauthorized();

        if (request.UserId != Guid.Empty && request.UserId != userId && !IsOperatorRole())
        {
            return Forbid();
        }

        if (string.IsNullOrWhiteSpace(request.IdempotencyKey))
        {
            return BadRequest(new { message = "A unique submission reference (idempotencyKey) is required." });
        }

        if (string.IsNullOrWhiteSpace(request.UpiId) || !request.UpiId.Contains('@') || request.UpiId.Trim().Length < 5)
        {
            return BadRequest(new { message = "Please enter a valid UPI ID (e.g. name@bank)." });
        }

        var user = await _userRepository.GetByIdAsync(userId);
        if (user == null || !user.IsActive)
        {
            return Unauthorized(new { message = "Account is not active." });
        }

        var settings = await _userRepository.GetColonySettingsAsync();
        if (request.Amount < settings.MinimumWithdrawalInr)
        {
            return BadRequest(new { message = $"Minimum withdrawal amount is ₹{settings.MinimumWithdrawalInr:N0}." });
        }

        // Server-side verification: Password OR (if SMS configured) valid payout OTP
        var verified = false;
        if (!string.IsNullOrWhiteSpace(request.VerificationPassword))
        {
            if (!_passwordHasher.VerifyPassword(request.VerificationPassword, user.PasswordHash))
            {
                return Unauthorized(new { message = "Incorrect account password. Payout authorization failed." });
            }
            verified = true;
        }
        else if (!string.IsNullOrWhiteSpace(request.OtpCode))
        {
            var caps = _capabilities.GetCapabilities();
            if (!caps.SmsDeliveryConfigured)
            {
                return StatusCode(503, new
                {
                    code = "SMS_NOT_CONFIGURED",
                    message = "SMS payout OTP is disabled because SmsGateway is not configured. Enter your account password to authorize."
                });
            }

            var key = userId.ToString();
            if (!_payoutOtpCache.TryGetValue(key, out var cached) || cached.ExpiresAt < DateTime.UtcNow)
            {
                return BadRequest(new { message = "Payout verification code has expired. Please request a new code." });
            }

            if (cached.Code != request.OtpCode.Trim())
            {
                return BadRequest(new { message = "Invalid payout verification code." });
            }

            _payoutOtpCache.TryRemove(key, out _);
            verified = true;
        }

        if (!verified)
        {
            return BadRequest(new { message = "Server-side verification is required to submit a withdrawal." });
        }

        var memberName = $"{user.FirstName} {user.LastName}".Trim();
        var result = await _userRepository.CreateAtomicWithdrawalAsync(
            user.Id,
            user.Email,
            string.IsNullOrWhiteSpace(memberName) ? user.Email : memberName,
            request.Amount,
            request.UpiId,
            request.IdempotencyKey.Trim(),
            settings.MinimumWithdrawalInr
        );

        if (result.Withdrawal == null)
        {
            return BadRequest(new { message = result.ErrorMessage ?? "Unable to submit withdrawal." });
        }

        return Ok(new
        {
            success = true,
            isDuplicate = result.IsDuplicate,
            cashbackBalance = result.NewCashbackBalance,
            message = result.IsDuplicate
                ? $"Withdrawal already recorded under reference {result.Withdrawal.ReferenceCode}."
                : $"Withdrawal request {result.Withdrawal.ReferenceCode} submitted for ₹{request.Amount:N2} to {request.UpiId.Trim()}.",
            withdrawal = MapWithdrawalDto(result.Withdrawal)
        });
    }

    [HttpPost("swap-cashback")]
    public async Task<IActionResult> SwapCashback([FromBody] SwapCashbackDto request)
    {
        var userId = GetCurrentUserId();
        if (userId == Guid.Empty) return Unauthorized();

        if (request.UserId != Guid.Empty && request.UserId != userId && !IsOperatorRole())
        {
            return Forbid();
        }

        if (request.CashbackAmount < 100)
        {
            return BadRequest(new { message = "Minimum cashback conversion amount is ₹100." });
        }

        var settings = await _userRepository.GetColonySettingsAsync();
        if (settings.CashbackToGrainMultiplier <= 0)
        {
            return BadRequest(new { message = "Cashback conversion is currently disabled." });
        }

        var multiplier = settings.CashbackToGrainMultiplier;
        var res = await _userRepository.SwapCashbackAtomicAsync(userId, request.CashbackAmount, multiplier);

        if (!res.Success)
        {
            return BadRequest(new { message = res.ErrorMessage ?? "Conversion failed." });
        }

        return Ok(new
        {
            success = true,
            cashbackSwapped = request.CashbackAmount,
            grainsCredited = res.GrainsEarned,
            cashbackBalance = res.NewCashbackBalance,
            grainsBalance = res.NewGrainsBalance,
            message = $"Converted ₹{request.CashbackAmount:N2} cashback to {res.GrainsEarned} Colony Grains ({multiplier}×)."
        });
    }

    public static object MapWithdrawalDto(WithdrawalRequest w) => new
    {
        w.Id,
        w.ReferenceCode,
        w.UserId,
        w.UserEmail,
        w.UserName,
        w.Amount,
        w.UpiId,
        Status = w.Status.ToString(),
        StatusLabel = w.Status switch
        {
            WithdrawalStatus.Pending => "Pending",
            WithdrawalStatus.Approved => "Approved (Awaiting Transfer)",
            WithdrawalStatus.Paid => "Paid",
            WithdrawalStatus.Rejected => "Rejected",
            _ => w.Status.ToString()
        },
        w.UtrNumber,
        w.AdminNote,
        w.ReviewedByName,
        w.ReviewedByEmail,
        w.ProcessedAt,
        w.PaidAtUtc,
        CreatedAt = w.CreatedAtUtc,
        w.CreatedAtUtc,
        AuditLogs = w.AuditLogs.Select(a => new
        {
            a.Id,
            a.Status,
            a.ActorName,
            a.ActorRole,
            a.Note,
            a.PayoutReference,
            CreatedAtUtc = a.CreatedAtUtc
        })
    };
}

public record RequestPayoutOtpDto(Guid UserId, decimal Amount, string UpiId);
public record WithdrawRequestDto(Guid UserId, decimal Amount, string UpiId, string IdempotencyKey, string? VerificationPassword = null, string? OtpCode = null);
public record SwapCashbackDto(Guid UserId, decimal CashbackAmount);
