using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Affinovas.Application.Common.Interfaces;
using Affinovas.Domain.Entities;
using Affinovas.Domain.Enums;

namespace Affinovas.Api.Controllers;

[Authorize(Roles = "SuperAdmin,Admin,Manager")]
[ApiController]
[Route("api/[controller]")]
public class AdminController : ApiControllerBase
{
    private readonly IUserRepository _userRepository;
    private readonly ISystemCapabilitiesService _capabilities;

    public AdminController(
        IUserRepository userRepository,
        ISystemCapabilitiesService capabilities)
    {
        _userRepository = userRepository;
        _capabilities = capabilities;
    }

    [HttpGet("overview")]
    public async Task<IActionResult> GetOverview()
    {
        var users = (await _userRepository.GetAllAsync()).ToList();
        var withdrawals = (await _userRepository.GetWithdrawalsAsync()).ToList();
        var merchants = (await _userRepository.GetMerchantsAsync()).ToList();
        var settings = await _userRepository.GetColonySettingsAsync();
        var caps = _capabilities.GetCapabilities();

        var pendingWithdrawals = withdrawals.Where(w => w.Status == WithdrawalStatus.Pending).ToList();
        var approvedAwaiting = withdrawals.Where(w => w.Status == WithdrawalStatus.Approved).ToList();
        var paidWithdrawals = withdrawals.Where(w => w.Status == WithdrawalStatus.Paid).ToList();

        return Ok(new
        {
            kpis = new
            {
                totalAnts = users.Count,
                circulatingGrains = users.Sum(u => u.GrainsBalance),
                vaultReserveInr = users.Sum(u => u.CashbackBalance),
                cashbackDisbursedInr = paidWithdrawals.Sum(w => w.Amount),
                approvedAwaitingCount = approvedAwaiting.Count,
                approvedAwaitingAmount = approvedAwaiting.Sum(w => w.Amount),
                pendingPayoutCount = pendingWithdrawals.Count,
                pendingPayoutAmount = pendingWithdrawals.Sum(w => w.Amount),
                activeMerchants = merchants.Count(m => m.IsActive)
            },
            systemHealth = "Operational",
            colonySettings = settings,
            capabilities = caps
        });
    }

    [HttpGet("members")]
    public async Task<IActionResult> GetMembers([FromQuery] string? search)
    {
        var users = await _userRepository.GetAllAsync();
        var query = users.AsEnumerable();

        if (!string.IsNullOrWhiteSpace(search))
        {
            query = query.Where(u =>
                u.FirstName.Contains(search, StringComparison.OrdinalIgnoreCase) ||
                u.LastName.Contains(search, StringComparison.OrdinalIgnoreCase) ||
                u.Email.Contains(search, StringComparison.OrdinalIgnoreCase) ||
                u.PhoneNumber.Contains(search, StringComparison.OrdinalIgnoreCase) ||
                u.ReferralCode.Contains(search, StringComparison.OrdinalIgnoreCase));
        }

        return Ok(query.Select(u => new
        {
            u.Id,
            Name = $"{u.FirstName} {u.LastName}".Trim(),
            u.Email,
            u.PhoneNumber,
            UserType = (int)u.Role,
            Role = u.Role.ToString().ToLowerInvariant(),
            u.ReferralCode,
            u.ReferredBy,
            u.GrainsBalance,
            u.CashbackBalance,
            u.UpiId,
            u.DirectAntsCount,
            u.ActiveBranchDepth,
            u.IsActive,
            CreatedAt = u.CreatedAtUtc
        }));
    }

    [HttpPost("members/{id}/toggle-status")]
    public async Task<IActionResult> ToggleMemberStatus(Guid id)
    {
        var user = await _userRepository.GetByIdAsync(id);
        if (user == null) return NotFound(new { message = "Member not found." });

        if (user.Role == UserRole.SuperAdmin)
        {
            return BadRequest(new { message = "Master SuperAdmin account cannot be suspended." });
        }

        user.IsActive = !user.IsActive;
        await _userRepository.UpdateAsync(user);

        return Ok(new
        {
            success = true,
            isActive = user.IsActive,
            message = $"{user.FirstName} is now {(user.IsActive ? "Active" : "Suspended")}."
        });
    }

    [HttpGet("withdrawals")]
    public async Task<IActionResult> GetWithdrawals()
    {
        var withdrawals = await _userRepository.GetWithdrawalsAsync();
        return Ok(withdrawals.Select(UserController.MapWithdrawalDto));
    }

    [HttpPost("withdrawals/{id}/process")]
    public async Task<IActionResult> ProcessWithdrawal(Guid id, [FromBody] ProcessWithdrawalDto request)
    {
        var actorId = GetCurrentUserId();
        var actorUser = actorId != Guid.Empty ? await _userRepository.GetByIdAsync(actorId) : null;
        var actorName = actorUser != null ? $"{actorUser.FirstName} {actorUser.LastName}".Trim() : GetCurrentUserName();
        var actorEmail = actorUser?.Email ?? GetCurrentUserEmail();
        var actorRole = actorUser?.Role.ToString() ?? GetCurrentUserRole();

        WithdrawalStatus targetStatus;
        if (request.ConfirmPaid)
        {
            var caps = _capabilities.GetCapabilities();
            if (!caps.PayoutConfirmationConfigured)
            {
                return StatusCode(503, new
                {
                    code = "PAYOUT_GATEWAY_NOT_CONFIGURED",
                    payoutConfirmationConfigured = false,
                    missingConfig = caps.MissingPayoutConfig,
                    message = "Live payout transfer confirmation ('Paid') is disabled because PayoutGateway is not configured."
                });
            }

            if (string.IsNullOrWhiteSpace(request.UtrNumber))
            {
                return BadRequest(new { message = "A verified bank/gateway payout reference is required to mark Paid." });
            }

            targetStatus = WithdrawalStatus.Paid;
        }
        else
        {
            targetStatus = request.Approved ? WithdrawalStatus.Approved : WithdrawalStatus.Rejected;
        }

        var result = await _userRepository.ProcessWithdrawalAtomicAsync(
            id,
            targetStatus,
            request.ConfirmPaid ? request.UtrNumber : null, // Never fabricate UTR when approving without gateway confirmation
            request.Note,
            actorId,
            actorName,
            actorRole,
            actorEmail
        );

        if (result.Withdrawal == null)
        {
            return BadRequest(new { message = result.ErrorMessage ?? "Unable to process withdrawal." });
        }

        return Ok(new
        {
            success = true,
            status = result.Withdrawal.Status.ToString(),
            withdrawal = UserController.MapWithdrawalDto(result.Withdrawal)
        });
    }

    [Authorize(Roles = "SuperAdmin")]
    [HttpPost("members/{id}/role")]
    public async Task<IActionResult> UpdateUserRole(Guid id, [FromBody] UpdateRoleDto dto)
    {
        var user = await _userRepository.GetByIdAsync(id);
        if (user == null) return NotFound(new { message = "User not found." });

        if (user.Role == UserRole.SuperAdmin)
        {
            return BadRequest(new { message = "Root SuperAdmin role cannot be modified." });
        }

        UserRole parsedRole;
        if (int.TryParse(dto.Role, out var numRole) && Enum.IsDefined(typeof(UserRole), numRole))
        {
            parsedRole = (UserRole)numRole;
        }
        else if (!Enum.TryParse(dto.Role, true, out parsedRole))
        {
            return BadRequest(new { message = "Invalid role specified." });
        }

        user.Role = parsedRole;
        await _userRepository.UpdateAsync(user);
        return Ok(new
        {
            success = true,
            userType = (int)user.Role,
            role = user.Role.ToString().ToLowerInvariant(),
            message = $"Updated role for {user.FirstName} to {user.Role}."
        });
    }

    [Authorize(Roles = "SuperAdmin,Admin")]
    [HttpGet("merchants")]
    public async Task<IActionResult> GetMerchants()
    {
        var merchants = await _userRepository.GetMerchantsAsync();
        return Ok(merchants.Select(m => new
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
        }));
    }

    [Authorize(Roles = "SuperAdmin,Admin")]
    [HttpPut("merchants/{id}")]
    public async Task<IActionResult> UpdateMerchant(Guid id, [FromBody] UpdateMerchantDto dto)
    {
        var updated = await _userRepository.UpdateMerchantAsync(
            id,
            dto.CashbackRate,
            dto.IsActive,
            dto.TrackingTimeline,
            dto.Exclusions
        );
        if (updated == null) return NotFound(new { message = "Merchant not found." });

        return Ok(new { success = true, merchant = updated });
    }

    [Authorize(Roles = "SuperAdmin,Admin")]
    [HttpGet("settings")]
    public async Task<IActionResult> GetSettings()
    {
        var settings = await _userRepository.GetColonySettingsAsync();
        var caps = _capabilities.GetCapabilities();
        return Ok(new
        {
            settings.MinimumWithdrawalInr,
            settings.DirectBonusGrains,
            settings.CashbackToGrainMultiplier,
            settings.RegistrationsOpen,
            settings.RequireReferralCode,
            // Read-only architectural constants (kept informational)
            settings.EntryFeeGrains,
            settings.LevelExpansionMultiplier,
            settings.MaxLevelsPerBranch,
            settings.GrainToInrRatio,
            capabilities = caps
        });
    }

    [Authorize(Roles = "SuperAdmin,Admin")]
    [HttpPut("settings")]
    public async Task<IActionResult> UpdateSettings([FromBody] UpdateSettingsDto? dto)
    {
        if (dto == null)
        {
            return BadRequest(new { message = "Settings payload is required." });
        }

        var current = await _userRepository.GetColonySettingsAsync();
        var fieldErrors = new Dictionary<string, string>();

        decimal nextMinWithdrawal = current.MinimumWithdrawalInr;
        if (dto.MinimumWithdrawalInr.HasValue)
        {
            var val = dto.MinimumWithdrawalInr.Value;
            if (val < 1m || val > 100000m)
            {
                fieldErrors["minimumWithdrawalInr"] = "Minimum withdrawal must be between ₹1 and ₹100,000.";
            }
            else if (decimal.Round(val, 2) != val)
            {
                fieldErrors["minimumWithdrawalInr"] = "Minimum withdrawal supports at most 2 decimal places.";
            }
            else
            {
                nextMinWithdrawal = val;
            }
        }

        int nextDirectBonus = current.DirectBonusGrains;
        if (dto.DirectBonusGrains.HasValue)
        {
            var val = dto.DirectBonusGrains.Value;
            if (val != decimal.Truncate(val))
            {
                fieldErrors["directBonusGrains"] = "Direct referral bonus must be a whole number of Grains.";
            }
            else if (val < 0m || val > 10000m)
            {
                fieldErrors["directBonusGrains"] = "Direct referral bonus must be between 0 and 10,000 Grains (0 disables bonus).";
            }
            else
            {
                nextDirectBonus = (int)val;
            }
        }

        decimal nextMultiplier = current.CashbackToGrainMultiplier;
        if (dto.CashbackToGrainMultiplier.HasValue)
        {
            var val = dto.CashbackToGrainMultiplier.Value;
            if (val < 0.1m || val > 10m)
            {
                fieldErrors["cashbackToGrainMultiplier"] = "Conversion multiplier must be between 0.1× and 10.0×.";
            }
            else if (decimal.Round(val, 2) != val)
            {
                fieldErrors["cashbackToGrainMultiplier"] = "Conversion multiplier supports at most 2 decimal places.";
            }
            else
            {
                nextMultiplier = val;
            }
        }

        if (fieldErrors.Count > 0)
        {
            return BadRequest(new
            {
                message = fieldErrors.Values.First(),
                fieldErrors
            });
        }

        // Apply all validated changes together atomically
        current.MinimumWithdrawalInr = nextMinWithdrawal;
        current.DirectBonusGrains = nextDirectBonus;
        current.CashbackToGrainMultiplier = nextMultiplier;
        if (dto.RegistrationsOpen.HasValue) current.RegistrationsOpen = dto.RegistrationsOpen.Value;
        if (dto.RequireReferralCode.HasValue) current.RequireReferralCode = dto.RequireReferralCode.Value;

        var saved = await _userRepository.UpdateColonySettingsAsync(current);
        return Ok(new { success = true, settings = saved });
    }
}

public record ProcessWithdrawalDto(bool Approved, string? UtrNumber, string? Note, bool ConfirmPaid = false);
public record UpdateMerchantDto(decimal? CashbackRate, bool? IsActive, string? TrackingTimeline = null, string? Exclusions = null);
public record UpdateSettingsDto(
    decimal? DirectBonusGrains,
    decimal? CashbackToGrainMultiplier,
    decimal? MinimumWithdrawalInr,
    bool? RegistrationsOpen,
    bool? RequireReferralCode);
public record UpdateRoleDto(string Role);
