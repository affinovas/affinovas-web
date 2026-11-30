using Affinovas.Application.Common.Interfaces;
using Affinovas.Domain.Entities;

namespace Affinovas.Infrastructure.Services;

public class ColonyMatrixService : IColonyMatrixService
{
    private readonly IUserRepository _userRepository;

    private static readonly (int Level, int Ants, string Multiplier, int Bonus)[] MatrixTiers = new[]
    {
        (1, 5, "5 Direct Base", 100),
        (2, 25, "5× Multiplier", 200),
        (3, 125, "5× Multiplier", 300),
        (4, 625, "5× Multiplier", 400),
        (5, 3125, "5× Multiplier", 500),
        (6, 15625, "5× Multiplier", 600),
        (7, 78125, "5× Multiplier", 700),
        (8, 390625, "5× Multiplier", 800),
        (9, 1953125, "5× Multiplier", 900),
        (10, 9765625, "5× Multiplier", 1000),
    };

    public ColonyMatrixService(IUserRepository userRepository)
    {
        _userRepository = userRepository;
    }

    public async Task ProcessNewReferralAsync(User newUser, string? referralCode)
    {
        if (string.IsNullOrWhiteSpace(referralCode)) return;

        var sponsor = await _userRepository.GetByReferralCodeAsync(referralCode.Trim());
        if (sponsor == null) return;

        // 1. Credit direct bonus of +20 Grains to sponsor
        sponsor.GrainsBalance += 20;
        sponsor.DirectAntsCount += 1;

        await _userRepository.CreateTransactionAsync(new ColonyTransaction
        {
            UserId = sponsor.Id,
            Description = $"🤝 Direct Sponsor Bonus (+20 Grains from {newUser.FirstName})",
            Category = "DirectBonus",
            Amount = 20,
            IsGrains = true,
            IsNegative = false,
            Status = "Settled"
        });

        // 2. Check Level 1 Base Milestone (5 Direct Base = +100 Grains)
        if (sponsor.DirectAntsCount == 5)
        {
            sponsor.GrainsBalance += 100;
            sponsor.ActiveBranchDepth = Math.Max(sponsor.ActiveBranchDepth, 1);

            await _userRepository.CreateTransactionAsync(new ColonyTransaction
            {
                UserId = sponsor.Id,
                Description = "⭐ Level 1 Base Milestone Completed (+100 Grains Unlocked)",
                Category = "Milestone",
                Amount = 100,
                IsGrains = true,
                IsNegative = false,
                Status = "Settled"
            });
        }
        else if (sponsor.DirectAntsCount > 5 && sponsor.DirectAntsCount % 5 == 0)
        {
            // Additional completed 5-direct base cluster
            var clusterNum = sponsor.DirectAntsCount / 5;
            sponsor.GrainsBalance += 100;

            await _userRepository.CreateTransactionAsync(new ColonyTransaction
            {
                UserId = sponsor.Id,
                Description = $"⭐ Matrix Cluster #{clusterNum} Base Completed (+100 Grains)",
                Category = "Milestone",
                Amount = 100,
                IsGrains = true,
                IsNegative = false,
                Status = "Settled"
            });
        }

        await _userRepository.UpdateAsync(sponsor);

        // 3. Propagate network downline counter up the ancestor chain (up to 10 generations)
        var currentAncestorCode = sponsor.ReferredBy;
        var currentGen = 2; // Level 2 for sponsor's sponsor

        while (!string.IsNullOrWhiteSpace(currentAncestorCode) && currentGen <= 10)
        {
            var ancestor = await _userRepository.GetByReferralCodeAsync(currentAncestorCode);
            if (ancestor == null) break;

            // Check if ancestor achieves generation milestone
            var tier = MatrixTiers.FirstOrDefault(t => t.Level == currentGen);
            if (tier.Level > 0)
            {
                // In production, when tree density hits tier.Ants, award milestone
                if (ancestor.ActiveBranchDepth < currentGen)
                {
                    ancestor.ActiveBranchDepth = currentGen;
                    await _userRepository.UpdateAsync(ancestor);
                }
            }

            currentAncestorCode = ancestor.ReferredBy;
            currentGen++;
        }
    }

    public async Task<ColonyMatrixStatusDto> GetMatrixStatusAsync(Guid userId)
    {
        var user = await _userRepository.GetByIdAsync(userId);
        if (user == null)
        {
            return new ColonyMatrixStatusDto(0, 1, 0, 0, false, new List<MatrixTierStatusDto>(), new List<ColonyBaseSlotDto>());
        }

        var directDownlines = (await _userRepository.GetDirectDownlinesAsync(user.ReferralCode)).ToList();
        var directCount = directDownlines.Count;
        var isLevel1Complete = directCount >= 5;

        // Build 5 Direct Base slots
        var baseSlots = new List<ColonyBaseSlotDto>();
        for (int i = 1; i <= 5; i++)
        {
            if (i <= directDownlines.Count)
            {
                var ant = directDownlines[i - 1];
                baseSlots.Add(new ColonyBaseSlotDto(
                    i,
                    $"{ant.FirstName} {ant.LastName}".Trim(),
                    ant.ReferralCode,
                    true,
                    ant.CreatedAtUtc
                ));
            }
            else
            {
                baseSlots.Add(new ColonyBaseSlotDto(
                    i,
                    null,
                    null,
                    false,
                    null
                ));
            }
        }

        // Build 10 Tiers status
        var tierStatuses = new List<MatrixTierStatusDto>();
        foreach (var t in MatrixTiers)
        {
            var isUnlocked = t.Level <= user.ActiveBranchDepth || (t.Level == 1 && isLevel1Complete);
            tierStatuses.Add(new MatrixTierStatusDto(
                t.Level,
                t.Ants,
                t.Multiplier,
                t.Bonus,
                t.Level == 1 ? directCount : (isUnlocked ? t.Ants : 0),
                isUnlocked
            ));
        }

        return new ColonyMatrixStatusDto(
            directCount,
            user.ActiveBranchDepth,
            user.GrainsBalance,
            user.CashbackBalance,
            isLevel1Complete,
            tierStatuses,
            baseSlots
        );
    }

    public async Task<ColonyTreeDto> GetDownlineTreeAsync(Guid userId)
    {
        var user = await _userRepository.GetByIdAsync(userId);
        if (user == null)
        {
            return new ColonyTreeDto("", "User", "Member", "", 0, 0, new List<ColonyTreeNodeDto>());
        }

        var directDownlines = (await _userRepository.GetDirectDownlinesAsync(user.ReferralCode)).ToList();
        var branchNodes = new List<ColonyTreeNodeDto>();

        foreach (var direct in directDownlines)
        {
            var subDownlines = (await _userRepository.GetDirectDownlinesAsync(direct.ReferralCode)).ToList();

            branchNodes.Add(new ColonyTreeNodeDto(
                direct.Id.ToString(),
                $"{direct.FirstName} {direct.LastName}".Trim(),
                direct.Role.ToString(),
                direct.ReferralCode,
                direct.ActiveBranchDepth,
                subDownlines.Count,
                direct.GrainsBalance,
                subDownlines.Select(sub => new ColonyTreeNodeDto(
                    sub.Id.ToString(),
                    $"{sub.FirstName} {sub.LastName}".Trim(),
                    "Sub-Ant",
                    sub.ReferralCode,
                    sub.ActiveBranchDepth,
                    0,
                    sub.GrainsBalance,
                    new List<ColonyTreeNodeDto>()
                )).ToList()
            ));
        }

        var totalNetworkCount = directDownlines.Count + branchNodes.Sum(b => b.SubDownlines.Count);

        return new ColonyTreeDto(
            user.Id.ToString(),
            $"{user.FirstName} {user.LastName}".Trim(),
            user.Role.ToString(),
            user.ReferralCode,
            user.GrainsBalance,
            totalNetworkCount,
            branchNodes
        );
    }
}
