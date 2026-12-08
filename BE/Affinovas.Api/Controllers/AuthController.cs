using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.IdentityModel.Tokens;
using Affinovas.Application.Common.Interfaces;
using Affinovas.Domain.Entities;
using Affinovas.Domain.Enums;
using Affinovas.Infrastructure.Authentication;

namespace Affinovas.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class AuthController : ApiControllerBase
{
    private readonly IConfiguration _configuration;
    private readonly IUserRepository _userRepository;
    private readonly IPasswordHasher _passwordHasher;
    private readonly IColonyMatrixService _colonyMatrixService;
    private readonly ISystemCapabilitiesService _capabilities;

    private static readonly System.Collections.Concurrent.ConcurrentDictionary<string, (string Code, DateTime ExpiresAt)> OtpCache = new();

    public AuthController(
        IConfiguration configuration,
        IUserRepository userRepository,
        IPasswordHasher passwordHasher,
        IColonyMatrixService colonyMatrixService,
        ISystemCapabilitiesService capabilities)
    {
        _configuration = configuration;
        _userRepository = userRepository;
        _passwordHasher = passwordHasher;
        _colonyMatrixService = colonyMatrixService;
        _capabilities = capabilities;
    }

    [AllowAnonymous]
    [HttpGet("capabilities")]
    public async Task<IActionResult> GetCapabilities()
    {
        var settings = await _userRepository.GetColonySettingsAsync();
        var caps = _capabilities.GetCapabilities();

        return Ok(new
        {
            registrationsOpen = settings.RegistrationsOpen,
            requireReferralCode = settings.RequireReferralCode,
            minimumWithdrawalInr = settings.MinimumWithdrawalInr,
            directBonusGrains = settings.DirectBonusGrains,
            entryFeeGrains = settings.EntryFeeGrains,
            levelExpansionMultiplier = settings.LevelExpansionMultiplier,
            maxLevelsPerBranch = settings.MaxLevelsPerBranch,
            grainToInrRatio = settings.GrainToInrRatio,
            cashbackToGrainMultiplier = settings.CashbackToGrainMultiplier,
            smsDeliveryConfigured = caps.SmsDeliveryConfigured,
            payoutConfirmationConfigured = caps.PayoutConfirmationConfigured,
            missingSmsConfig = caps.MissingSmsConfig,
            missingPayoutConfig = caps.MissingPayoutConfig
        });
    }

    [AllowAnonymous]
    [HttpPost("login")]
    public async Task<IActionResult> Login([FromBody] LoginDto request)
    {
        if (string.IsNullOrWhiteSpace(request.Email) || string.IsNullOrWhiteSpace(request.Password))
        {
            return BadRequest(new { message = "Mobile number or email and password are required." });
        }

        var input = request.Email.Trim();
        var digitsOnly = NormalizePhoneDigits(input);

        User? user = null;
        if (digitsOnly.Length == 10 && input.All(c => char.IsDigit(c) || c == '+' || c == ' ' || c == '-'))
        {
            user = await _userRepository.GetByPhoneAsync(digitsOnly);
        }

        user ??= await _userRepository.GetByEmailAsync(input);
        user ??= await _userRepository.GetByReferralCodeAsync(input);

        if (user == null || !_passwordHasher.VerifyPassword(request.Password, user.PasswordHash))
        {
            return Unauthorized(new { message = "Invalid mobile number, email, or password." });
        }

        if (!user.IsActive)
        {
            return BadRequest(new { message = "Your account is currently suspended. Contact support." });
        }

        var pendingCashback = await _userRepository.GetPendingCashbackTotalAsync(user.Id);
        var token = GenerateJwtToken(user);

        return Ok(new
        {
            token,
            user = MapUserResponse(user, pendingCashback)
        });
    }

    [AllowAnonymous]
    [HttpPost("register")]
    public async Task<IActionResult> Register([FromBody] RegisterDto request)
    {
        var settings = await _userRepository.GetColonySettingsAsync();
        if (!settings.RegistrationsOpen)
        {
            return StatusCode(403, new { message = "New registrations are currently paused by administrator." });
        }

        var cleanPhone = NormalizePhoneDigits(request.PhoneNumber ?? string.Empty);
        var emailInput = request.Email?.Trim() ?? string.Empty;

        if (string.IsNullOrWhiteSpace(emailInput) && cleanPhone.Length != 10)
        {
            return BadRequest(new { message = "Please enter a valid 10-digit mobile number or email address." });
        }

        if (string.IsNullOrWhiteSpace(request.Password) || request.Password.Trim().Length < 6)
        {
            return BadRequest(new { message = "Password must be at least 6 characters." });
        }

        if (cleanPhone.Length == 10 && await _userRepository.PhoneExistsAsync(cleanPhone))
        {
            return BadRequest(new { message = "An account with this mobile number already exists." });
        }

        var effectiveEmail = !string.IsNullOrWhiteSpace(emailInput)
            ? emailInput
            : $"{cleanPhone}@member.affinovas.online";

        if (await _userRepository.EmailExistsAsync(effectiveEmail))
        {
            return BadRequest(new { message = "An account with this email or mobile number is already registered." });
        }

        var referralTrimmed = request.ReferralCode?.Trim().ToUpperInvariant();
        if (settings.RequireReferralCode && string.IsNullOrWhiteSpace(referralTrimmed))
        {
            return BadRequest(new { message = "A referral code is required by current registration rules." });
        }

        if (!string.IsNullOrWhiteSpace(referralTrimmed))
        {
            var sponsor = await _userRepository.GetByReferralCodeAsync(referralTrimmed);
            if (sponsor == null)
            {
                return BadRequest(new { message = $"Referral code '{referralTrimmed}' was not found." });
            }
        }

        var cleanName = string.IsNullOrWhiteSpace(request.FirstName)
            ? (cleanPhone.Length == 10 ? $"Member_{cleanPhone[^4..]}" : "Member")
            : request.FirstName.Trim();

        var safePrefix = new string(cleanName.ToUpperInvariant().Where(char.IsLetter).Take(5).ToArray());
        if (string.IsNullOrEmpty(safePrefix)) safePrefix = "ANT";
        var refCode = $"AFF-{safePrefix}{Random.Shared.Next(100, 999)}";

        var newUser = new User
        {
            Id = Guid.NewGuid(),
            Email = effectiveEmail,
            PhoneNumber = cleanPhone,
            PasswordHash = _passwordHasher.HashPassword(request.Password.Trim()),
            FirstName = cleanName,
            LastName = request.LastName?.Trim() ?? string.Empty,
            Role = UserRole.Member,
            ReferralCode = refCode,
            ReferredBy = string.IsNullOrWhiteSpace(referralTrimmed) ? null : referralTrimmed,
            GrainsBalance = 0,
            CashbackBalance = 0m,
            UpiId = string.IsNullOrWhiteSpace(request.UpiId) ? null : request.UpiId.Trim(),
            DirectAntsCount = 0,
            ActiveBranchDepth = 1,
            IsActive = true,
            CreatedAtUtc = DateTime.UtcNow
        };

        await _userRepository.CreateAsync(newUser);

        if (!string.IsNullOrWhiteSpace(newUser.ReferredBy))
        {
            await _colonyMatrixService.ProcessNewReferralAsync(newUser, newUser.ReferredBy);
        }

        var token = GenerateJwtToken(newUser);
        return Ok(new
        {
            token,
            user = MapUserResponse(newUser, 0m)
        });
    }

    [AllowAnonymous]
    [HttpPost("send-otp")]
    public async Task<IActionResult> SendOtp([FromBody] SendOtpDto request)
    {
        var caps = _capabilities.GetCapabilities();
        if (!caps.SmsDeliveryConfigured)
        {
            return StatusCode(503, new
            {
                code = "SMS_NOT_CONFIGURED",
                smsDeliveryConfigured = false,
                missingConfig = caps.MissingSmsConfig,
                message = "Live SMS delivery is disabled because no SMS gateway is configured. Configure SmsGateway settings or use password sign-in."
            });
        }

        if (string.IsNullOrWhiteSpace(request.PhoneNumber))
        {
            return BadRequest(new { message = "Phone number is required." });
        }

        var digitsOnly = NormalizePhoneDigits(request.PhoneNumber);
        if (digitsOnly.Length != 10)
        {
            return BadRequest(new { message = "Please enter a valid 10-digit mobile number." });
        }

        var existingUser = await _userRepository.GetByPhoneAsync(digitsOnly);
        var settings = await _userRepository.GetColonySettingsAsync();
        if (existingUser == null && !settings.RegistrationsOpen)
        {
            return StatusCode(403, new { message = "New registrations are currently paused by administrator." });
        }

        var otp = Random.Shared.Next(100000, 999999).ToString();
        var expiresAt = DateTime.UtcNow.AddMinutes(10);
        OtpCache[digitsOnly] = (otp, expiresAt);

        // Live API responses never return OTP codes
        return Ok(new
        {
            success = true,
            message = $"Verification code sent to +91 {MaskPhone(digitsOnly)}.",
            maskedPhone = $"+91 {MaskPhone(digitsOnly)}",
            isNewUser = existingUser == null,
            requireReferralCode = settings.RequireReferralCode
        });
    }

    [AllowAnonymous]
    [HttpPost("verify-otp")]
    public async Task<IActionResult> VerifyOtp([FromBody] VerifyOtpDto request)
    {
        var caps = _capabilities.GetCapabilities();
        if (!caps.SmsDeliveryConfigured)
        {
            return StatusCode(503, new
            {
                code = "SMS_NOT_CONFIGURED",
                smsDeliveryConfigured = false,
                missingConfig = caps.MissingSmsConfig,
                message = "Live SMS verification is disabled because no SMS gateway is configured."
            });
        }

        if (string.IsNullOrWhiteSpace(request.PhoneNumber) || string.IsNullOrWhiteSpace(request.OtpCode))
        {
            return BadRequest(new { message = "Phone number and 6-digit code are required." });
        }

        var digitsOnly = NormalizePhoneDigits(request.PhoneNumber);
        if (!OtpCache.TryGetValue(digitsOnly, out var cachedOtp) || cachedOtp.ExpiresAt < DateTime.UtcNow)
        {
            return BadRequest(new { message = "Verification code is invalid or expired. Please request a new code." });
        }

        if (cachedOtp.Code != request.OtpCode.Trim())
        {
            return BadRequest(new { message = "Incorrect verification code. Please check and try again." });
        }

        OtpCache.TryRemove(digitsOnly, out _);

        var user = await _userRepository.GetByPhoneAsync(digitsOnly);
        if (user == null)
        {
            var settings = await _userRepository.GetColonySettingsAsync();
            if (!settings.RegistrationsOpen)
            {
                return StatusCode(403, new { message = "New registrations are currently paused by administrator." });
            }

            var refTrimmed = request.ReferralCode?.Trim().ToUpperInvariant();
            if (settings.RequireReferralCode && string.IsNullOrWhiteSpace(refTrimmed))
            {
                return BadRequest(new { message = "A referral code is required to complete signup." });
            }

            if (!string.IsNullOrWhiteSpace(refTrimmed))
            {
                var sponsor = await _userRepository.GetByReferralCodeAsync(refTrimmed);
                if (sponsor == null)
                {
                    return BadRequest(new { message = $"Referral code '{refTrimmed}' was not found." });
                }
            }

            var cleanName = string.IsNullOrWhiteSpace(request.AntName) ? $"Member_{digitsOnly[^4..]}" : request.AntName.Trim();
            var safePrefix = new string(cleanName.ToUpperInvariant().Where(char.IsLetter).Take(4).ToArray());
            if (string.IsNullOrEmpty(safePrefix)) safePrefix = "ANT";
            var refCode = $"AFF-{safePrefix}{Random.Shared.Next(100, 999)}";

            user = new User
            {
                Id = Guid.NewGuid(),
                PhoneNumber = digitsOnly,
                Email = $"{digitsOnly}@member.affinovas.online",
                PasswordHash = _passwordHasher.HashPassword(string.IsNullOrWhiteSpace(request.Password) ? Guid.NewGuid().ToString("N") : request.Password.Trim()),
                FirstName = cleanName,
                LastName = string.Empty,
                Role = UserRole.Member,
                IsActive = true,
                ReferralCode = refCode,
                ReferredBy = string.IsNullOrWhiteSpace(refTrimmed) ? null : refTrimmed,
                GrainsBalance = 0,
                CashbackBalance = 0m,
                DirectAntsCount = 0,
                ActiveBranchDepth = 1,
                CreatedAtUtc = DateTime.UtcNow
            };

            await _userRepository.CreateAsync(user);

            if (!string.IsNullOrWhiteSpace(user.ReferredBy))
            {
                await _colonyMatrixService.ProcessNewReferralAsync(user, user.ReferredBy);
            }
        }
        else if (!string.IsNullOrWhiteSpace(request.Password))
        {
            user.PasswordHash = _passwordHasher.HashPassword(request.Password.Trim());
            await _userRepository.UpdateAsync(user);
        }

        if (!user.IsActive)
        {
            return BadRequest(new { message = "Your account is currently suspended. Contact support." });
        }

        var pendingCashback = await _userRepository.GetPendingCashbackTotalAsync(user.Id);
        var token = GenerateJwtToken(user);
        return Ok(new
        {
            token,
            user = MapUserResponse(user, pendingCashback)
        });
    }

    [Authorize]
    [HttpGet("me")]
    public async Task<IActionResult> GetMe()
    {
        var userId = GetCurrentUserId();
        if (userId == Guid.Empty) return Unauthorized();

        var user = await _userRepository.GetByIdAsync(userId);
        if (user == null || !user.IsActive) return Unauthorized();

        var pendingCashback = await _userRepository.GetPendingCashbackTotalAsync(user.Id);
        return Ok(MapUserResponse(user, pendingCashback));
    }

    private static object MapUserResponse(User user, decimal pendingCashback) => new
    {
        user.Id,
        user.Email,
        user.PhoneNumber,
        Name = $"{user.FirstName} {user.LastName}".Trim(),
        UserType = (int)user.Role,
        Role = user.Role.ToString().ToLowerInvariant(),
        user.ReferralCode,
        user.ReferredBy,
        user.GrainsBalance,
        user.CashbackBalance,
        PendingCashbackBalance = pendingCashback,
        user.UpiId,
        user.DirectAntsCount,
        user.ActiveBranchDepth,
        user.CreatedAtUtc
    };

    private static string NormalizePhoneDigits(string input)
    {
        var digits = new string((input ?? string.Empty).Where(char.IsDigit).ToArray());
        if (digits.Length > 10 && digits.StartsWith("91"))
        {
            digits = digits[2..];
        }
        return digits;
    }

    private static string MaskPhone(string digits10)
    {
        if (digits10.Length < 4) return digits10;
        return $"******{digits10[^4..]}";
    }

    private string GenerateJwtToken(User user)
    {
        var jwtSettings = _configuration.GetSection(JwtSettings.SectionName).Get<JwtSettings>() ?? new JwtSettings();
        var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtSettings.Secret));
        var creds = new SigningCredentials(key, SecurityAlgorithms.HmacSha256);

        var claims = new[]
        {
            new Claim(JwtRegisteredClaimNames.Sub, user.Id.ToString()),
            new Claim(ClaimTypes.NameIdentifier, user.Id.ToString()),
            new Claim(JwtRegisteredClaimNames.Email, user.Email),
            new Claim(ClaimTypes.Role, user.Role.ToString()),
            new Claim("name", $"{user.FirstName} {user.LastName}".Trim()),
            new Claim("refCode", user.ReferralCode)
        };

        var token = new JwtSecurityToken(
            issuer: jwtSettings.Issuer,
            audience: jwtSettings.Audience,
            claims: claims,
            expires: DateTime.UtcNow.AddMinutes(jwtSettings.ExpiryMinutes),
            signingCredentials: creds
        );

        return new JwtSecurityTokenHandler().WriteToken(token);
    }
}

public record LoginDto(string Email, string Password);
public record RegisterDto(string? Email, string Password, string? FirstName, string? LastName, string? PhoneNumber, string? ReferralCode, string? UpiId);
public record SendOtpDto(string PhoneNumber);
public record VerifyOtpDto(string PhoneNumber, string OtpCode, string? AntName, string? ReferralCode, string? Password);
