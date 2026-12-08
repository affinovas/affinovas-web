using Affinovas.Domain.Common;

namespace Affinovas.Domain.Entities;

public enum WithdrawalStatus
{
    Pending = 1,
    Approved = 2,
    Rejected = 3,
    Paid = 4
}

public class WithdrawalRequest : BaseEntity
{
    public string ReferenceCode { get; set; } = string.Empty;
    public string IdempotencyKey { get; set; } = string.Empty;
    public Guid UserId { get; set; }
    public string UserEmail { get; set; } = string.Empty;
    public string UserName { get; set; } = string.Empty;
    public decimal Amount { get; set; }
    public string UpiId { get; set; } = string.Empty;
    public WithdrawalStatus Status { get; set; } = WithdrawalStatus.Pending;
    public string? UtrNumber { get; set; }
    public string? AdminNote { get; set; }
    public string? ReviewedByName { get; set; }
    public string? ReviewedByEmail { get; set; }
    public DateTime? ProcessedAt { get; set; }
    public DateTime? PaidAtUtc { get; set; }
    public List<WithdrawalAuditLog> AuditLogs { get; set; } = new();
}

public class WithdrawalAuditLog : BaseEntity
{
    public Guid WithdrawalId { get; set; }
    public string Status { get; set; } = string.Empty;
    public Guid? ActorUserId { get; set; }
    public string ActorName { get; set; } = string.Empty;
    public string ActorRole { get; set; } = string.Empty;
    public string? Note { get; set; }
    public string? PayoutReference { get; set; }
}
