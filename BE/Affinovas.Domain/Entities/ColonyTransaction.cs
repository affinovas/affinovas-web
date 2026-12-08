using Affinovas.Domain.Common;

namespace Affinovas.Domain.Entities;

public class ColonyTransaction : BaseEntity
{
    public Guid UserId { get; set; }
    public string Description { get; set; } = string.Empty;
    public string Category { get; set; } = "General"; // DirectBonus, Milestone, Cashback, Withdrawal, WithdrawalRefund, Swap
    public decimal Amount { get; set; }
    public bool IsGrains { get; set; } = true;
    public bool IsNegative { get; set; } = false;
    public string Status { get; set; } = "Settled"; // Settled, Pending, Approved, Paid, Rejected
    public string? ReferenceKey { get; set; }
}
