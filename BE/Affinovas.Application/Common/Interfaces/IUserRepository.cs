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
    Task<IEnumerable<ColonyTransaction>> GetTransactionsAsync(Guid userId);
    Task CreatePostbackAsync(CashbackPostback postback);
    Task<IEnumerable<CashbackPostback>> GetPostbacksAsync(Guid userId);
    Task UpdatePostbackStatusAsync(Guid id, string status);
}
