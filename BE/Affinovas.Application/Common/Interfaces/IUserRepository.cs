using Affinovas.Domain.Entities;

namespace Affinovas.Application.Common.Interfaces;

public interface IUserRepository
{
    Task<User?> GetByEmailAsync(string email);
    Task<User?> GetByPhoneAsync(string phone);
    Task<User?> GetByIdAsync(Guid id);
    Task<User?> GetByReferralCodeAsync(string referralCode);
    Task<IEnumerable<User>> GetDirectDownlinesAsync(string referralCode);
    Task<IEnumerable<User>> GetAllAsync();
    Task CreateAsync(User user);
    Task UpdateAsync(User user);
    Task<bool> EmailExistsAsync(string email);
    Task<bool> PhoneExistsAsync(string phone);

    // Transactions & Postbacks
    Task CreateTransactionAsync(ColonyTransaction tx);
    Task<bool> HasTransactionReferenceKeyAsync(Guid userId, string referenceKey);
    Task<IEnumerable<ColonyTransaction>> GetTransactionsAsync(Guid userId);
    Task CreatePostbackAsync(CashbackPostback postback);
    Task<IEnumerable<CashbackPostback>> GetPostbacksAsync(Guid userId);
    Task<decimal> GetPendingCashbackTotalAsync(Guid userId);
    Task UpdatePostbackStatusAsync(Guid id, string status);

    // Withdrawals & Atomic Operations
    Task<(WithdrawalRequest? Withdrawal, bool IsDuplicate, string? ErrorMessage, decimal NewCashbackBalance)> CreateAtomicWithdrawalAsync(
        Guid userId,
        string userEmail,
        string userName,
        decimal amount,
        string upiId,
        string idempotencyKey,
        decimal minimumWithdrawalInr);

    Task<IEnumerable<WithdrawalRequest>> GetWithdrawalsAsync(Guid? userId = null);
    Task<WithdrawalRequest?> GetWithdrawalByIdAsync(Guid id);

    Task<(WithdrawalRequest? Withdrawal, string? ErrorMessage)> ProcessWithdrawalAtomicAsync(
        Guid withdrawalId,
        WithdrawalStatus targetStatus,
        string? payoutReference,
        string? note,
        Guid actorUserId,
        string actorName,
        string actorRole,
        string actorEmail);

    Task<(bool Success, string? ErrorMessage, decimal NewCashbackBalance, long NewGrainsBalance, long GrainsEarned)> SwapCashbackAtomicAsync(
        Guid userId,
        decimal cashbackAmount,
        decimal multiplier);

    // Merchants & Colony Settings
    Task<IEnumerable<PartnerMerchant>> GetMerchantsAsync();
    Task<PartnerMerchant?> GetMerchantByIdAsync(Guid id);
    Task<PartnerMerchant?> UpdateMerchantAsync(Guid id, decimal? cashbackRate, bool? isActive, string? trackingTimeline, string? exclusions);
    Task<bool> IncrementMerchantClickAsync(Guid id);
    Task<ColonySettings> GetColonySettingsAsync();
    Task<ColonySettings> UpdateColonySettingsAsync(ColonySettings settings);
}
