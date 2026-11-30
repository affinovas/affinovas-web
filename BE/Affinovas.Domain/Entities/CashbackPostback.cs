using Affinovas.Domain.Common;

namespace Affinovas.Domain.Entities;

public class CashbackPostback : BaseEntity
{
    public string OrderId { get; set; } = string.Empty;
    public Guid UserId { get; set; }
    public string UserEmail { get; set; } = string.Empty;
    public string MerchantName { get; set; } = string.Empty;
    public decimal OrderAmount { get; set; }
    public decimal CashbackRate { get; set; }
    public decimal CashbackAmount { get; set; }
    public string Status { get; set; } = "Pending"; // Pending, Cleared, Rejected
    public string? ExternalNetwork { get; set; } // e.g. CueLinks, Admitad, Amazon
    public DateTime? SettledAtUtc { get; set; }
}
