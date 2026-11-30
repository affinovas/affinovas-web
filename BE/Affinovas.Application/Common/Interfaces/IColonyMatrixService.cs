using Affinovas.Domain.Entities;

namespace Affinovas.Application.Common.Interfaces;

public interface IColonyMatrixService
{
    Task ProcessNewReferralAsync(User newUser, string? referralCode);
    Task<ColonyMatrixStatusDto> GetMatrixStatusAsync(Guid userId);
    Task<ColonyTreeDto> GetDownlineTreeAsync(Guid userId);
}

public record ColonyMatrixStatusDto(
    int DirectAntsCount,
    int ActiveBranchDepth,
    long TotalHarvestedGrains,
    decimal CashbackBalance,
    bool Level1BaseCompleted,
    List<MatrixTierStatusDto> Tiers,
    List<ColonyBaseSlotDto> BaseSlots
);

public record MatrixTierStatusDto(
    int Level,
    int AntsRequired,
    string Multiplier,
    int MilestoneBonus,
    int CurrentAnts,
    bool IsUnlocked
);

public record ColonyBaseSlotDto(
    int SlotNumber,
    string? AntName,
    string? AntCode,
    bool IsFilled,
    DateTime? JoinedAt
);

public record ColonyTreeDto(
    string Id,
    string Name,
    string Role,
    string ReferralCode,
    long GrainsEarned,
    int TotalDownline,
    List<ColonyTreeNodeDto> DirectBranches
);

public record ColonyTreeNodeDto(
    string Id,
    string Name,
    string Role,
    string ReferralCode,
    int Level,
    int AntsCount,
    long GrainsContributed,
    List<ColonyTreeNodeDto> SubDownlines
);
