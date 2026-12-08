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
        if (sponsor == null || sponsor.Id == newUser.Id) return;

        var settings = await _userRepository.GetColonySettingsAsync();
        var directBonus = Math.Max(0, settings.DirectBonusGrains);

        // Prevent duplicate processing for same new user
        var directRefKey = $"DIRECT_{newUser.Id}";
        if (!await _userRepository.HasTransactionReferenceKeyAsync(sponsor.Id, directRefKey))
        {
            sponsor.DirectAntsCount += 1;

            if (directBonus > 0)
            {
                sponsor.GrainsBalance += directBonus;

                await _userRepository.CreateTransactionAsync(new ColonyTransaction
                {
                    UserId = sponsor.Id,
                    Description = $"Direct referral bonus (+{directBonus} Grains from {newUser.FirstName})",
                    Category = "DirectBonus",
                    Amount = directBonus,
                    IsGrains = true,
                    IsNegative = false,
                    Status = "Settled",
                    ReferenceKey = directRefKey
                });
            }
            else
            {
                // Still record a zero-amount marker so re-processing doesn't re-increment DirectAntsCount
                await _userRepository.CreateTransactionAsync(new ColonyTransaction
                {
                    UserId = sponsor.Id,
                    Description = $"Direct referral linked ({newUser.FirstName}) — bonus disabled (0 Grains)",
                    Category = "DirectBonus",
                    Amount = 0,
                    IsGrains = true,
                    IsNegative = false,
                    Status = "Settled",
                    ReferenceKey = directRefKey
                });
            }

            // Level 1 cluster milestones (every 5 direct referrals)
            if (sponsor.DirectAntsCount >= 5 && sponsor.DirectAntsCount % 5 == 0)
            {
                var clusterNum = sponsor.DirectAntsCount / 5;
                var l1RefKey = clusterNum == 1 ? "MILESTONE_L1" : $"MILESTONE_L1_C{clusterNum}";
                if (!await _userRepository.HasTransactionReferenceKeyAsync(sponsor.Id, l1RefKey))
                {
                    sponsor.GrainsBalance += 100;
                    sponsor.ActiveBranchDepth = Math.Max(sponsor.ActiveBranchDepth, 1);

                    await _userRepository.CreateTransactionAsync(new ColonyTransaction
                    {
                        UserId = sponsor.Id,
                        Description = clusterNum == 1
                            ? "Level 1 milestone completed (+100 Grains)"
                            : $"Level 1 cluster #{clusterNum} completed (+100 Grains)",
                        Category = "Milestone",
                        Amount = 100,
                        IsGrains = true,
                        IsNegative = false,
                        Status = "Settled",
                        ReferenceKey = l1RefKey
                    });
                }
            }

            await _userRepository.UpdateAsync(sponsor);
        }

        // Load all users once to accurately evaluate ancestor downline level counts (Levels 2–10)
        var allUsers = (await _userRepository.GetAllAsync()).ToList();
        var byCode = allUsers
            .Where(u => !string.IsNullOrWhiteSpace(u.ReferralCode))
            .GroupBy(u => u.ReferralCode.Trim().ToUpperInvariant())
            .ToDictionary(g => g.Key, g => g.First());

        var childrenBySponsor = allUsers
            .Where(u => !string.IsNullOrWhiteSpace(u.ReferredBy))
            .GroupBy(u => u.ReferredBy!.Trim().ToUpperInvariant())
            .ToDictionary(g => g.Key, g => g.ToList());

        var currentAncestorCode = sponsor.ReferredBy?.Trim().ToUpperInvariant();
        var currentGen = 2;
        var visitedAncestors = new HashSet<Guid> { sponsor.Id, newUser.Id };

        while (!string.IsNullOrWhiteSpace(currentAncestorCode) && currentGen <= 10)
        {
            if (!byCode.TryGetValue(currentAncestorCode, out var ancestor)) break;
            if (!visitedAncestors.Add(ancestor.Id)) break; // Cycle guard

            var tier = MatrixTiers.FirstOrDefault(t => t.Level == currentGen);
            if (tier.Level > 0)
            {
                var countsByLevel = ComputeLevelCounts(ancestor.ReferralCode, childrenBySponsor, 10);
                var countAtTier = countsByLevel.GetValueOrDefault(currentGen, 0);
                var updated = false;

                if (ancestor.ActiveBranchDepth < currentGen && countAtTier > 0)
                {
                    ancestor.ActiveBranchDepth = currentGen;
                    updated = true;
                }

                // Award level milestone bonus ONLY when real count at this generation reaches required ants
                if (countAtTier >= tier.Ants)
                {
                    var refKey = $"MILESTONE_L{tier.Level}";
                    if (!await _userRepository.HasTransactionReferenceKeyAsync(ancestor.Id, refKey))
                    {
                        ancestor.GrainsBalance += tier.Bonus;
                        updated = true;

                        await _userRepository.CreateTransactionAsync(new ColonyTransaction
                        {
                            UserId = ancestor.Id,
                            Description = $"Level {tier.Level} milestone completed (+{tier.Bonus} Grains)",
                            Category = "Milestone",
                            Amount = tier.Bonus,
                            IsGrains = true,
                            IsNegative = false,
                            Status = "Settled",
                            ReferenceKey = refKey
                        });
                    }
                }

                if (updated)
                {
                    await _userRepository.UpdateAsync(ancestor);
                }
            }

            currentAncestorCode = ancestor.ReferredBy?.Trim().ToUpperInvariant();
            currentGen++;
        }
    }

    public async Task<ColonyMatrixStatusDto> GetMatrixStatusAsync(Guid userId)
    {
        var user = await _userRepository.GetByIdAsync(userId);
        if (user == null)
        {
            return new ColonyMatrixStatusDto(
                0, 1, 0, 0m, 0m, false, 0, 0,
                new List<MatrixTierStatusDto>(),
                new List<ColonyBaseSlotDto>());
        }

        var allUsers = (await _userRepository.GetAllAsync()).ToList();
        var childrenBySponsor = allUsers
            .Where(u => !string.IsNullOrWhiteSpace(u.ReferredBy))
            .GroupBy(u => u.ReferredBy!.Trim().ToUpperInvariant())
            .ToDictionary(g => g.Key, g => g.OrderBy(x => x.CreatedAtUtc).ToList());

        var directDownlines = childrenBySponsor.GetValueOrDefault(user.ReferralCode.Trim().ToUpperInvariant(), new List<User>());
        var directCount = directDownlines.Count;
        var isLevel1Complete = directCount >= 5;

        // True per-level counts computed from database tree
        var countsByLevel = ComputeLevelCounts(user.ReferralCode, childrenBySponsor, 10);

        // Actual credited transactions from DB
        var txs = (await _userRepository.GetTransactionsAsync(userId)).ToList();
        var creditedMilestoneKeys = txs
            .Where(t => t.Category == "Milestone" && !string.IsNullOrWhiteSpace(t.ReferenceKey))
            .Select(t => t.ReferenceKey!)
            .ToHashSet(StringComparer.OrdinalIgnoreCase);

        var creditedDirectGrains = (long)txs
            .Where(t => t.Category == "DirectBonus" && !t.IsNegative)
            .Sum(t => t.Amount);

        var creditedMilestoneGrains = (long)txs
            .Where(t => t.Category == "Milestone" && !t.IsNegative)
            .Sum(t => t.Amount);

        var pendingCashback = await _userRepository.GetPendingCashbackTotalAsync(userId);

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
                baseSlots.Add(new ColonyBaseSlotDto(i, null, null, false, null));
            }
        }

        // Build 10 Tiers status strictly reflecting real DB counts and real API credits
        var tierStatuses = new List<MatrixTierStatusDto>();
        foreach (var t in MatrixTiers)
        {
            var actualAnts = countsByLevel.GetValueOrDefault(t.Level, 0);
            var isUnlocked = actualAnts >= t.Ants;
            var isCredited = creditedMilestoneKeys.Contains($"MILESTONE_L{t.Level}") ||
                             (t.Level == 1 && creditedMilestoneKeys.Any(k => k.StartsWith("MILESTONE_L1", StringComparison.OrdinalIgnoreCase)));

            tierStatuses.Add(new MatrixTierStatusDto(
                t.Level,
                t.Ants,
                t.Multiplier,
                t.Bonus,
                actualAnts,
                isUnlocked,
                isCredited
            ));
        }

        var deepestLevelWithMembers = countsByLevel.Where(kv => kv.Value > 0).Select(kv => kv.Key).DefaultIfEmpty(1).Max();

        return new ColonyMatrixStatusDto(
            directCount,
            Math.Max(user.ActiveBranchDepth, deepestLevelWithMembers),
            user.GrainsBalance,
            user.CashbackBalance,
            pendingCashback,
            isLevel1Complete,
            creditedDirectGrains,
            creditedMilestoneGrains,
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
                    "Member",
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

    private static Dictionary<int, int> ComputeLevelCounts(
        string rootReferralCode,
        Dictionary<string, List<User>> childrenBySponsor,
        int maxDepth)
    {
        var counts = new Dictionary<int, int>();
        var visited = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
        {
            rootReferralCode.Trim().ToUpperInvariant()
        };

        var currentCodes = new List<string> { rootReferralCode.Trim().ToUpperInvariant() };
        for (int level = 1; level <= maxDepth; level++)
        {
            var nextCodes = new List<string>();
            int count = 0;

            foreach (var code in currentCodes)
            {
                if (!childrenBySponsor.TryGetValue(code, out var children)) continue;
                foreach (var child in children)
                {
                    var childCode = child.ReferralCode?.Trim().ToUpperInvariant();
                    if (string.IsNullOrEmpty(childCode) || !visited.Add(childCode)) continue;
                    count++;
                    nextCodes.Add(childCode);
                }
            }

            counts[level] = count;
            if (nextCodes.Count == 0) break;
            currentCodes = nextCodes;
        }

        return counts;
    }
}
