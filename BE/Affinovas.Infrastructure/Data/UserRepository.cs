using System.Data;
using Dapper;
using Microsoft.Data.Sqlite;
using Affinovas.Application.Common.Interfaces;
using Affinovas.Domain.Entities;
using Affinovas.Domain.Enums;

namespace Affinovas.Infrastructure.Data;

public class UserRepository : IUserRepository
{
    private readonly ISqlConnectionFactory _connectionFactory;

    public UserRepository(ISqlConnectionFactory connectionFactory)
    {
        _connectionFactory = connectionFactory;
    }

    public async Task<User?> GetByEmailAsync(string email)
    {
        using var conn = _connectionFactory.CreateConnection();
        var row = await conn.QuerySingleOrDefaultAsync<UserDbModel>(
            "SELECT * FROM Users WHERE Email = @Email COLLATE NOCASE LIMIT 1;",
            new { Email = email.Trim() }
        );

        return row != null ? MapToEntity(row) : null;
    }

    public async Task<User?> GetByPhoneAsync(string phone)
    {
        var normalized = NormalizePhoneDigits(phone);
        using var conn = _connectionFactory.CreateConnection();
        var row = await conn.QuerySingleOrDefaultAsync<UserDbModel>(
            "SELECT * FROM Users WHERE PhoneNumber = @Phone OR PhoneNumber = @PlusPhone LIMIT 1;",
            new { Phone = normalized, PlusPhone = $"+91{normalized}" }
        );

        return row != null ? MapToEntity(row) : null;
    }

    public async Task<User?> GetByIdAsync(Guid id)
    {
        using var conn = _connectionFactory.CreateConnection();
        var row = await conn.QuerySingleOrDefaultAsync<UserDbModel>(
            "SELECT * FROM Users WHERE Id = @Id LIMIT 1;",
            new { Id = id.ToString() }
        );

        return row != null ? MapToEntity(row) : null;
    }

    public async Task<User?> GetByReferralCodeAsync(string referralCode)
    {
        if (string.IsNullOrWhiteSpace(referralCode)) return null;
        using var conn = _connectionFactory.CreateConnection();
        var row = await conn.QuerySingleOrDefaultAsync<UserDbModel>(
            "SELECT * FROM Users WHERE ReferralCode = @Code COLLATE NOCASE LIMIT 1;",
            new { Code = referralCode.Trim() }
        );

        return row != null ? MapToEntity(row) : null;
    }

    public async Task<IEnumerable<User>> GetDirectDownlinesAsync(string referralCode)
    {
        if (string.IsNullOrWhiteSpace(referralCode)) return Enumerable.Empty<User>();
        using var conn = _connectionFactory.CreateConnection();
        var rows = await conn.QueryAsync<UserDbModel>(
            "SELECT * FROM Users WHERE ReferredBy = @Code COLLATE NOCASE ORDER BY CreatedAtUtc ASC;",
            new { Code = referralCode.Trim() }
        );

        return rows.Select(MapToEntity);
    }

    public async Task<IEnumerable<User>> GetAllAsync()
    {
        using var conn = _connectionFactory.CreateConnection();
        var rows = await conn.QueryAsync<UserDbModel>("SELECT * FROM Users ORDER BY CreatedAtUtc DESC;");
        return rows.Select(MapToEntity);
    }

    public async Task<bool> EmailExistsAsync(string email)
    {
        using var conn = _connectionFactory.CreateConnection();
        var count = await conn.ExecuteScalarAsync<int>(
            "SELECT COUNT(1) FROM Users WHERE Email = @Email COLLATE NOCASE;",
            new { Email = email.Trim() }
        );
        return count > 0;
    }

    public async Task<bool> PhoneExistsAsync(string phone)
    {
        var normalized = NormalizePhoneDigits(phone);
        using var conn = _connectionFactory.CreateConnection();
        var count = await conn.ExecuteScalarAsync<int>(
            "SELECT COUNT(1) FROM Users WHERE PhoneNumber = @Phone OR PhoneNumber = @PlusPhone;",
            new { Phone = normalized, PlusPhone = $"+91{normalized}" }
        );
        return count > 0;
    }

    public async Task CreateAsync(User user)
    {
        using var conn = _connectionFactory.CreateConnection();
        await conn.ExecuteAsync(@"
            INSERT INTO Users (
                Id, Email, PhoneNumber, PasswordHash, FirstName, LastName, Role, IsActive,
                ReferralCode, ReferredBy, GrainsBalance, CashbackBalance, UpiId,
                DirectAntsCount, ActiveBranchDepth, CreatedAtUtc
            ) VALUES (
                @Id, @Email, @PhoneNumber, @PasswordHash, @FirstName, @LastName, @Role, @IsActive,
                @ReferralCode, @ReferredBy, @GrainsBalance, @CashbackBalance, @UpiId,
                @DirectAntsCount, @ActiveBranchDepth, @CreatedAtUtc
            );
        ", new
        {
            Id = user.Id.ToString(),
            user.Email,
            PhoneNumber = user.PhoneNumber ?? string.Empty,
            user.PasswordHash,
            user.FirstName,
            user.LastName,
            Role = (int)user.Role,
            IsActive = user.IsActive ? 1 : 0,
            user.ReferralCode,
            user.ReferredBy,
            user.GrainsBalance,
            user.CashbackBalance,
            user.UpiId,
            user.DirectAntsCount,
            user.ActiveBranchDepth,
            CreatedAtUtc = user.CreatedAtUtc.ToString("o")
        });
    }

    public async Task UpdateAsync(User user)
    {
        using var conn = _connectionFactory.CreateConnection();
        await conn.ExecuteAsync(@"
            UPDATE Users SET
                FirstName = @FirstName,
                LastName = @LastName,
                PasswordHash = @PasswordHash,
                Role = @Role,
                IsActive = @IsActive,
                GrainsBalance = @GrainsBalance,
                CashbackBalance = @CashbackBalance,
                UpiId = @UpiId,
                DirectAntsCount = @DirectAntsCount,
                ActiveBranchDepth = @ActiveBranchDepth,
                UpdatedAtUtc = @UpdatedAtUtc
            WHERE Id = @Id;
        ", new
        {
            Id = user.Id.ToString(),
            user.FirstName,
            user.LastName,
            user.PasswordHash,
            Role = (int)user.Role,
            IsActive = user.IsActive ? 1 : 0,
            user.GrainsBalance,
            user.CashbackBalance,
            user.UpiId,
            user.DirectAntsCount,
            user.ActiveBranchDepth,
            UpdatedAtUtc = DateTime.UtcNow.ToString("o")
        });
    }

    public async Task CreateTransactionAsync(ColonyTransaction tx)
    {
        using var conn = _connectionFactory.CreateConnection();
        await conn.ExecuteAsync(@"
            INSERT INTO ColonyTransactions (
                Id, UserId, Description, Category, Amount, IsGrains, IsNegative, Status, ReferenceKey, CreatedAtUtc
            ) VALUES (
                @Id, @UserId, @Description, @Category, @Amount, @IsGrains, @IsNegative, @Status, @ReferenceKey, @CreatedAtUtc
            );
        ", new
        {
            Id = tx.Id.ToString(),
            UserId = tx.UserId.ToString(),
            tx.Description,
            tx.Category,
            tx.Amount,
            IsGrains = tx.IsGrains ? 1 : 0,
            IsNegative = tx.IsNegative ? 1 : 0,
            tx.Status,
            tx.ReferenceKey,
            CreatedAtUtc = tx.CreatedAtUtc.ToString("o")
        });
    }

    public async Task<bool> HasTransactionReferenceKeyAsync(Guid userId, string referenceKey)
    {
        using var conn = _connectionFactory.CreateConnection();
        var count = await conn.ExecuteScalarAsync<int>(
            "SELECT COUNT(1) FROM ColonyTransactions WHERE UserId = @UserId AND ReferenceKey = @ReferenceKey;",
            new { UserId = userId.ToString(), ReferenceKey = referenceKey }
        );
        return count > 0;
    }

    public async Task<IEnumerable<ColonyTransaction>> GetTransactionsAsync(Guid userId)
    {
        using var conn = _connectionFactory.CreateConnection();
        var rows = await conn.QueryAsync<TransactionDbModel>(
            "SELECT * FROM ColonyTransactions WHERE UserId = @UserId ORDER BY CreatedAtUtc DESC LIMIT 100;",
            new { UserId = userId.ToString() }
        );

        return rows.Select(r => new ColonyTransaction
        {
            Id = Guid.Parse(r.Id),
            UserId = Guid.Parse(r.UserId),
            Description = r.Description,
            Category = r.Category,
            Amount = Convert.ToDecimal(r.Amount),
            IsGrains = r.IsGrains == 1,
            IsNegative = r.IsNegative == 1,
            Status = r.Status,
            ReferenceKey = r.ReferenceKey,
            CreatedAtUtc = DateTime.TryParse(r.CreatedAtUtc, out var dt) ? dt : DateTime.UtcNow
        });
    }

    public async Task CreatePostbackAsync(CashbackPostback postback)
    {
        using var conn = _connectionFactory.CreateConnection();
        await conn.ExecuteAsync(@"
            INSERT INTO CashbackPostbacks (
                Id, OrderId, UserId, UserEmail, MerchantName, OrderAmount, CashbackRate,
                CashbackAmount, Status, ExternalNetwork, CreatedAtUtc
            ) VALUES (
                @Id, @OrderId, @UserId, @UserEmail, @MerchantName, @OrderAmount, @CashbackRate,
                @CashbackAmount, @Status, @ExternalNetwork, @CreatedAtUtc
            );
        ", new
        {
            Id = postback.Id.ToString(),
            postback.OrderId,
            UserId = postback.UserId.ToString(),
            postback.UserEmail,
            postback.MerchantName,
            postback.OrderAmount,
            postback.CashbackRate,
            postback.CashbackAmount,
            postback.Status,
            postback.ExternalNetwork,
            CreatedAtUtc = postback.CreatedAtUtc.ToString("o")
        });
    }

    public async Task<IEnumerable<CashbackPostback>> GetPostbacksAsync(Guid userId)
    {
        using var conn = _connectionFactory.CreateConnection();
        var rows = await conn.QueryAsync<PostbackDbModel>(
            "SELECT * FROM CashbackPostbacks WHERE UserId = @UserId ORDER BY CreatedAtUtc DESC;",
            new { UserId = userId.ToString() }
        );

        return rows.Select(r => new CashbackPostback
        {
            Id = Guid.Parse(r.Id),
            OrderId = r.OrderId,
            UserId = Guid.Parse(r.UserId),
            UserEmail = r.UserEmail,
            MerchantName = r.MerchantName,
            OrderAmount = Convert.ToDecimal(r.OrderAmount),
            CashbackRate = Convert.ToDecimal(r.CashbackRate),
            CashbackAmount = Convert.ToDecimal(r.CashbackAmount),
            Status = r.Status,
            ExternalNetwork = r.ExternalNetwork,
            CreatedAtUtc = DateTime.TryParse(r.CreatedAtUtc, out var dt) ? dt : DateTime.UtcNow
        });
    }

    public async Task<decimal> GetPendingCashbackTotalAsync(Guid userId)
    {
        using var conn = _connectionFactory.CreateConnection();
        var total = await conn.ExecuteScalarAsync<double>(
            "SELECT COALESCE(SUM(CashbackAmount), 0) FROM CashbackPostbacks WHERE UserId = @UserId AND Status = 'Pending';",
            new { UserId = userId.ToString() }
        );
        return Convert.ToDecimal(total);
    }

    public async Task UpdatePostbackStatusAsync(Guid id, string status)
    {
        using var conn = _connectionFactory.CreateConnection();
        await conn.ExecuteAsync(
            "UPDATE CashbackPostbacks SET Status = @Status, SettledAtUtc = @Now WHERE Id = @Id;",
            new { Id = id.ToString(), Status = status, Now = DateTime.UtcNow.ToString("o") }
        );
    }

    public async Task<(WithdrawalRequest? Withdrawal, bool IsDuplicate, string? ErrorMessage, decimal NewCashbackBalance)> CreateAtomicWithdrawalAsync(
        Guid userId,
        string userEmail,
        string userName,
        decimal amount,
        string upiId,
        string idempotencyKey,
        decimal minimumWithdrawalInr)
    {
        using var conn = _connectionFactory.CreateConnection();
        if (conn is SqliteConnection sqliteConn)
        {
            await sqliteConn.ExecuteAsync("BEGIN IMMEDIATE;");
        }
        else
        {
            conn.BeginTransaction();
        }

        try
        {
            // 1. Idempotency check (prevents double submission / retried request from creating a second withdrawal)
            var existingRow = await conn.QuerySingleOrDefaultAsync<WithdrawalDbModel>(
                "SELECT * FROM WithdrawalRequests WHERE IdempotencyKey = @Key LIMIT 1;",
                new { Key = idempotencyKey }
            );

            if (existingRow != null)
            {
                if (!string.Equals(existingRow.UserId, userId.ToString(), StringComparison.OrdinalIgnoreCase))
                {
                    await ExecuteRollbackAsync(conn);
                    return (null, false, "Idempotency key belongs to another request.", 0m);
                }

                var currentBal = Convert.ToDecimal(await conn.ExecuteScalarAsync<double>(
                    "SELECT CashbackBalance FROM Users WHERE Id = @Id;",
                    new { Id = userId.ToString() }
                ));

                var mappedExisting = MapWithdrawal(existingRow);
                mappedExisting.AuditLogs = (await LoadAuditLogsInternalAsync(conn, mappedExisting.Id)).ToList();
                await ExecuteRollbackAsync(conn);
                return (mappedExisting, true, null, currentBal);
            }

            // 2. Balance and rule verification inside atomic transaction
            var userRow = await conn.QuerySingleOrDefaultAsync<UserDbModel>(
                "SELECT * FROM Users WHERE Id = @Id LIMIT 1;",
                new { Id = userId.ToString() }
            );

            if (userRow == null)
            {
                await ExecuteRollbackAsync(conn);
                return (null, false, "Member account not found.", 0m);
            }

            var currentCashback = Convert.ToDecimal(userRow.CashbackBalance);
            if (amount < minimumWithdrawalInr)
            {
                await ExecuteRollbackAsync(conn);
                return (null, false, $"Minimum withdrawal amount is ₹{minimumWithdrawalInr:N0}.", currentCashback);
            }

            if (currentCashback < amount)
            {
                await ExecuteRollbackAsync(conn);
                return (null, false, $"Insufficient withdrawable balance. Available: ₹{currentCashback:N2}.", currentCashback);
            }

            var now = DateTime.UtcNow;
            var newBalance = currentCashback - amount;

            // 3. Atomic balance deduction guarded by CashbackBalance >= @Amount
            var rowsUpdated = await conn.ExecuteAsync(@"
                UPDATE Users
                SET CashbackBalance = CashbackBalance - @Amount,
                    UpiId = @UpiId,
                    UpdatedAtUtc = @Now
                WHERE Id = @Id AND CashbackBalance >= @Amount;
            ", new
            {
                Id = userId.ToString(),
                Amount = Convert.ToDouble(amount),
                UpiId = upiId.Trim(),
                Now = now.ToString("o")
            });

            if (rowsUpdated != 1)
            {
                await ExecuteRollbackAsync(conn);
                return (null, false, "Concurrent balance update detected. Please retry.", currentCashback);
            }

            // 4. Create persisted withdrawal record with unique reference code
            var reqId = Guid.NewGuid();
            var refCode = $"WDR-{now:yyyyMMdd}-{reqId.ToString("N")[..6].ToUpperInvariant()}";

            var withdrawal = new WithdrawalRequest
            {
                Id = reqId,
                ReferenceCode = refCode,
                IdempotencyKey = idempotencyKey,
                UserId = userId,
                UserEmail = userEmail,
                UserName = userName,
                Amount = amount,
                UpiId = upiId.Trim(),
                Status = WithdrawalStatus.Pending,
                CreatedAtUtc = now
            };

            await conn.ExecuteAsync(@"
                INSERT INTO WithdrawalRequests (
                    Id, ReferenceCode, IdempotencyKey, UserId, UserEmail, UserName,
                    Amount, UpiId, Status, CreatedAtUtc
                ) VALUES (
                    @Id, @ReferenceCode, @IdempotencyKey, @UserId, @UserEmail, @UserName,
                    @Amount, @UpiId, @Status, @CreatedAtUtc
                );
            ", new
            {
                Id = withdrawal.Id.ToString(),
                withdrawal.ReferenceCode,
                withdrawal.IdempotencyKey,
                UserId = withdrawal.UserId.ToString(),
                withdrawal.UserEmail,
                withdrawal.UserName,
                Amount = Convert.ToDouble(withdrawal.Amount),
                withdrawal.UpiId,
                Status = (int)withdrawal.Status,
                CreatedAtUtc = now.ToString("o")
            });

            // 5. Record initial audit log entry
            var audit = new WithdrawalAuditLog
            {
                Id = Guid.NewGuid(),
                WithdrawalId = withdrawal.Id,
                Status = "Pending",
                ActorUserId = userId,
                ActorName = userName,
                ActorRole = "Member",
                Note = $"Submitted UPI withdrawal to {withdrawal.UpiId}",
                CreatedAtUtc = now
            };

            await conn.ExecuteAsync(@"
                INSERT INTO WithdrawalAuditLogs (
                    Id, WithdrawalId, Status, ActorUserId, ActorName, ActorRole, Note, PayoutReference, CreatedAtUtc
                ) VALUES (
                    @Id, @WithdrawalId, @Status, @ActorUserId, @ActorName, @ActorRole, @Note, NULL, @CreatedAtUtc
                );
            ", new
            {
                Id = audit.Id.ToString(),
                WithdrawalId = audit.WithdrawalId.ToString(),
                audit.Status,
                ActorUserId = audit.ActorUserId?.ToString(),
                audit.ActorName,
                audit.ActorRole,
                audit.Note,
                CreatedAtUtc = now.ToString("o")
            });

            withdrawal.AuditLogs = new List<WithdrawalAuditLog> { audit };

            // 6. Record matching ledger transaction
            await conn.ExecuteAsync(@"
                INSERT INTO ColonyTransactions (
                    Id, UserId, Description, Category, Amount, IsGrains, IsNegative, Status, ReferenceKey, CreatedAtUtc
                ) VALUES (
                    @Id, @UserId, @Description, 'Withdrawal', @Amount, 0, 1, 'Pending', @RefCode, @Now
                );
            ", new
            {
                Id = Guid.NewGuid().ToString(),
                UserId = userId.ToString(),
                Description = $"UPI Payout Request ({withdrawal.UpiId}) • {refCode}",
                Amount = Convert.ToDouble(amount),
                RefCode = refCode,
                Now = now.ToString("o")
            });

            await ExecuteCommitAsync(conn);
            return (withdrawal, false, null, newBalance);
        }
        catch
        {
            await ExecuteRollbackAsync(conn);
            throw;
        }
    }

    public async Task<IEnumerable<WithdrawalRequest>> GetWithdrawalsAsync(Guid? userId = null)
    {
        using var conn = _connectionFactory.CreateConnection();
        var sql = userId.HasValue
            ? "SELECT * FROM WithdrawalRequests WHERE UserId = @UserId ORDER BY CreatedAtUtc DESC;"
            : "SELECT * FROM WithdrawalRequests ORDER BY CreatedAtUtc DESC;";

        var rows = (await conn.QueryAsync<WithdrawalDbModel>(sql, new { UserId = userId?.ToString() })).ToList();
        if (rows.Count == 0) return Enumerable.Empty<WithdrawalRequest>();

        var ids = rows.Select(r => r.Id).ToList();
        var logRows = (await conn.QueryAsync<WithdrawalAuditDbModel>(
            "SELECT * FROM WithdrawalAuditLogs WHERE WithdrawalId IN @Ids ORDER BY CreatedAtUtc ASC;",
            new { Ids = ids }
        )).ToList();

        var logsByWithdrawal = logRows
            .Select(MapAuditLog)
            .GroupBy(l => l.WithdrawalId)
            .ToDictionary(g => g.Key, g => g.ToList());

        return rows.Select(r =>
        {
            var entity = MapWithdrawal(r);
            if (logsByWithdrawal.TryGetValue(entity.Id, out var logs))
            {
                entity.AuditLogs = logs;
            }
            return entity;
        });
    }

    public async Task<WithdrawalRequest?> GetWithdrawalByIdAsync(Guid id)
    {
        using var conn = _connectionFactory.CreateConnection();
        var row = await conn.QuerySingleOrDefaultAsync<WithdrawalDbModel>(
            "SELECT * FROM WithdrawalRequests WHERE Id = @Id LIMIT 1;",
            new { Id = id.ToString() }
        );
        if (row == null) return null;

        var entity = MapWithdrawal(row);
        entity.AuditLogs = (await LoadAuditLogsInternalAsync(conn, entity.Id)).ToList();
        return entity;
    }

    public async Task<(WithdrawalRequest? Withdrawal, string? ErrorMessage)> ProcessWithdrawalAtomicAsync(
        Guid withdrawalId,
        WithdrawalStatus targetStatus,
        string? payoutReference,
        string? note,
        Guid actorUserId,
        string actorName,
        string actorRole,
        string actorEmail)
    {
        using var conn = _connectionFactory.CreateConnection();
        if (conn is SqliteConnection sqliteConn)
        {
            await sqliteConn.ExecuteAsync("BEGIN IMMEDIATE;");
        }
        else
        {
            conn.BeginTransaction();
        }

        try
        {
            var row = await conn.QuerySingleOrDefaultAsync<WithdrawalDbModel>(
                "SELECT * FROM WithdrawalRequests WHERE Id = @Id LIMIT 1;",
                new { Id = withdrawalId.ToString() }
            );

            if (row == null)
            {
                await ExecuteRollbackAsync(conn);
                return (null, "Withdrawal request not found.");
            }

            var currentStatus = (WithdrawalStatus)row.Status;
            if (currentStatus == WithdrawalStatus.Rejected)
            {
                await ExecuteRollbackAsync(conn);
                return (null, "Rejected withdrawals cannot be modified.");
            }

            if (currentStatus == WithdrawalStatus.Paid)
            {
                await ExecuteRollbackAsync(conn);
                return (null, "Withdrawal has already been confirmed as Paid.");
            }

            if (targetStatus == WithdrawalStatus.Approved && currentStatus != WithdrawalStatus.Pending)
            {
                await ExecuteRollbackAsync(conn);
                return (null, "Only pending withdrawals can be approved.");
            }

            if (targetStatus == WithdrawalStatus.Paid && currentStatus != WithdrawalStatus.Pending && currentStatus != WithdrawalStatus.Approved)
            {
                await ExecuteRollbackAsync(conn);
                return (null, "Withdrawal cannot be marked paid from current status.");
            }

            var now = DateTime.UtcNow;
            var cleanRef = string.IsNullOrWhiteSpace(payoutReference) ? row.UtrNumber : payoutReference.Trim();
            var statusLabel = targetStatus.ToString();
            var cleanNote = string.IsNullOrWhiteSpace(note)
                ? targetStatus switch
                {
                    WithdrawalStatus.Approved => "Approved for transfer; awaiting bank confirmation",
                    WithdrawalStatus.Paid => "Transfer confirmed",
                    WithdrawalStatus.Rejected => "Rejected by operator and refunded to wallet",
                    _ => ""
                }
                : note.Trim();

            await conn.ExecuteAsync(@"
                UPDATE WithdrawalRequests
                SET Status = @Status,
                    UtrNumber = @UtrNumber,
                    AdminNote = @AdminNote,
                    ReviewedByName = @ActorName,
                    ReviewedByEmail = @ActorEmail,
                    ProcessedAtUtc = @Now,
                    PaidAtUtc = CASE WHEN @Status = 4 THEN @Now ELSE PaidAtUtc END
                WHERE Id = @Id;
            ", new
            {
                Id = withdrawalId.ToString(),
                Status = (int)targetStatus,
                UtrNumber = cleanRef,
                AdminNote = cleanNote,
                ActorName = actorName,
                ActorEmail = actorEmail,
                Now = now.ToString("o")
            });

            // Update matching withdrawal ledger status
            var ledgerStatus = targetStatus == WithdrawalStatus.Approved
                ? "Approved (Awaiting Transfer)"
                : targetStatus.ToString();

            await conn.ExecuteAsync(@"
                UPDATE ColonyTransactions
                SET Status = @LedgerStatus
                WHERE UserId = @UserId AND ReferenceKey = @RefCode AND Category = 'Withdrawal';
            ", new
            {
                LedgerStatus = ledgerStatus,
                UserId = row.UserId,
                RefCode = row.ReferenceCode
            });

            // If rejected, atomically refund cashback balance back to the member and log refund transaction
            if (targetStatus == WithdrawalStatus.Rejected)
            {
                await conn.ExecuteAsync(@"
                    UPDATE Users
                    SET CashbackBalance = CashbackBalance + @Amount,
                        UpdatedAtUtc = @Now
                    WHERE Id = @UserId;
                ", new
                {
                    UserId = row.UserId,
                    Amount = row.Amount,
                    Now = now.ToString("o")
                });

                await conn.ExecuteAsync(@"
                    INSERT INTO ColonyTransactions (
                        Id, UserId, Description, Category, Amount, IsGrains, IsNegative, Status, ReferenceKey, CreatedAtUtc
                    ) VALUES (
                        @Id, @UserId, @Description, 'WithdrawalRefund', @Amount, 0, 0, 'Settled', @RefCode, @Now
                    );
                ", new
                {
                    Id = Guid.NewGuid().ToString(),
                    UserId = row.UserId,
                    Description = $"Refund for rejected withdrawal {row.ReferenceCode}",
                    Amount = row.Amount,
                    RefCode = $"{row.ReferenceCode}-REFUND",
                    Now = now.ToString("o")
                });
            }

            // Append immutable audit trail record
            await conn.ExecuteAsync(@"
                INSERT INTO WithdrawalAuditLogs (
                    Id, WithdrawalId, Status, ActorUserId, ActorName, ActorRole, Note, PayoutReference, CreatedAtUtc
                ) VALUES (
                    @Id, @WithdrawalId, @Status, @ActorUserId, @ActorName, @ActorRole, @Note, @PayoutReference, @CreatedAtUtc
                );
            ", new
            {
                Id = Guid.NewGuid().ToString(),
                WithdrawalId = withdrawalId.ToString(),
                Status = statusLabel,
                ActorUserId = actorUserId.ToString(),
                ActorName = actorName,
                ActorRole = actorRole,
                Note = cleanNote,
                PayoutReference = cleanRef,
                CreatedAtUtc = now.ToString("o")
            });

            await ExecuteCommitAsync(conn);

            var updated = await GetWithdrawalByIdAsync(withdrawalId);
            return (updated, null);
        }
        catch
        {
            await ExecuteRollbackAsync(conn);
            throw;
        }
    }

    public async Task<(bool Success, string? ErrorMessage, decimal NewCashbackBalance, long NewGrainsBalance, long GrainsEarned)> SwapCashbackAtomicAsync(
        Guid userId,
        decimal cashbackAmount,
        decimal multiplier)
    {
        if (cashbackAmount <= 0)
        {
            return (false, "Swap amount must be greater than zero.", 0m, 0, 0);
        }

        using var conn = _connectionFactory.CreateConnection();
        if (conn is SqliteConnection sqliteConn)
        {
            await sqliteConn.ExecuteAsync("BEGIN IMMEDIATE;");
        }
        else
        {
            conn.BeginTransaction();
        }

        try
        {
            var user = await conn.QuerySingleOrDefaultAsync<UserDbModel>(
                "SELECT * FROM Users WHERE Id = @Id LIMIT 1;",
                new { Id = userId.ToString() }
            );
            if (user == null)
            {
                await ExecuteRollbackAsync(conn);
                return (false, "User not found.", 0m, 0, 0);
            }

            var avail = Convert.ToDecimal(user.CashbackBalance);
            if (avail < cashbackAmount)
            {
                await ExecuteRollbackAsync(conn);
                return (false, $"Insufficient withdrawable cashback. Available: ₹{avail:N2}.", avail, user.GrainsBalance, 0);
            }

            var grainsEarned = (long)Math.Floor(cashbackAmount * multiplier);
            var now = DateTime.UtcNow;

            var updatedRows = await conn.ExecuteAsync(@"
                UPDATE Users
                SET CashbackBalance = CashbackBalance - @CashAmount,
                    GrainsBalance = GrainsBalance + @GrainsEarned,
                    UpdatedAtUtc = @Now
                WHERE Id = @Id AND CashbackBalance >= @CashAmount;
            ", new
            {
                Id = userId.ToString(),
                CashAmount = Convert.ToDouble(cashbackAmount),
                GrainsEarned = grainsEarned,
                Now = now.ToString("o")
            });

            if (updatedRows != 1)
            {
                await ExecuteRollbackAsync(conn);
                return (false, "Concurrent balance change detected. Please retry.", avail, user.GrainsBalance, 0);
            }

            await conn.ExecuteAsync(@"
                INSERT INTO ColonyTransactions (
                    Id, UserId, Description, Category, Amount, IsGrains, IsNegative, Status, ReferenceKey, CreatedAtUtc
                ) VALUES (
                    @Id, @UserId, @Description, 'Swap', @GrainsEarned, 1, 0, 'Settled', NULL, @Now
                );
            ", new
            {
                Id = Guid.NewGuid().ToString(),
                UserId = userId.ToString(),
                Description = $"Converted ₹{cashbackAmount:N2} Cashback to {grainsEarned} Grains ({multiplier}×)",
                GrainsEarned = Convert.ToDouble(grainsEarned),
                Now = now.ToString("o")
            });

            await ExecuteCommitAsync(conn);
            return (true, null, avail - cashbackAmount, user.GrainsBalance + grainsEarned, grainsEarned);
        }
        catch
        {
            await ExecuteRollbackAsync(conn);
            throw;
        }
    }

    public async Task<IEnumerable<PartnerMerchant>> GetMerchantsAsync()
    {
        using var conn = _connectionFactory.CreateConnection();
        var rows = await conn.QueryAsync<MerchantDbModel>("SELECT * FROM PartnerMerchants ORDER BY CashbackRate DESC, Name ASC;");
        return rows.Select(MapMerchant);
    }

    public async Task<PartnerMerchant?> GetMerchantByIdAsync(Guid id)
    {
        using var conn = _connectionFactory.CreateConnection();
        var row = await conn.QuerySingleOrDefaultAsync<MerchantDbModel>(
            "SELECT * FROM PartnerMerchants WHERE Id = @Id LIMIT 1;",
            new { Id = id.ToString() }
        );
        return row != null ? MapMerchant(row) : null;
    }

    public async Task<PartnerMerchant?> UpdateMerchantAsync(
        Guid id,
        decimal? cashbackRate,
        bool? isActive,
        string? trackingTimeline,
        string? exclusions)
    {
        using var conn = _connectionFactory.CreateConnection();
        var existing = await GetMerchantByIdAsync(id);
        if (existing == null) return null;

        var nextRate = cashbackRate ?? existing.CashbackRate;
        var nextActive = isActive ?? existing.IsActive;
        var nextTimeline = trackingTimeline != null ? (string.IsNullOrWhiteSpace(trackingTimeline) ? null : trackingTimeline.Trim()) : existing.TrackingTimeline;
        var nextExclusions = exclusions != null ? (string.IsNullOrWhiteSpace(exclusions) ? null : exclusions.Trim()) : existing.Exclusions;

        await conn.ExecuteAsync(@"
            UPDATE PartnerMerchants
            SET CashbackRate = @Rate,
                IsActive = @IsActive,
                TrackingTimeline = @Timeline,
                Exclusions = @Exclusions
            WHERE Id = @Id;
        ", new
        {
            Id = id.ToString(),
            Rate = Convert.ToDouble(nextRate),
            IsActive = nextActive ? 1 : 0,
            Timeline = nextTimeline,
            Exclusions = nextExclusions
        });

        return await GetMerchantByIdAsync(id);
    }

    public async Task<bool> IncrementMerchantClickAsync(Guid id)
    {
        using var conn = _connectionFactory.CreateConnection();
        var affected = await conn.ExecuteAsync(
            "UPDATE PartnerMerchants SET TotalClicks = TotalClicks + 1 WHERE Id = @Id;",
            new { Id = id.ToString() }
        );
        return affected > 0;
    }

    public async Task<ColonySettings> GetColonySettingsAsync()
    {
        using var conn = _connectionFactory.CreateConnection();
        var row = await conn.QuerySingleOrDefaultAsync<SettingsDbModel>(
            "SELECT * FROM ColonySettings WHERE Id = 1 LIMIT 1;"
        );

        if (row == null) return new ColonySettings();

        return new ColonySettings
        {
            EntryFeeGrains = row.EntryFeeGrains,
            DirectBonusGrains = row.DirectBonusGrains,
            LevelExpansionMultiplier = row.LevelExpansionMultiplier,
            MaxLevelsPerBranch = row.MaxLevelsPerBranch,
            GrainToInrRatio = Convert.ToDecimal(row.GrainToInrRatio),
            CashbackToGrainMultiplier = Convert.ToDecimal(row.CashbackToGrainMultiplier),
            MinimumWithdrawalInr = Convert.ToDecimal(row.MinimumWithdrawalInr),
            RegistrationsOpen = row.RegistrationsOpen == 1,
            RequireReferralCode = row.RequireReferralCode == 1
        };
    }

    public async Task<ColonySettings> UpdateColonySettingsAsync(ColonySettings settings)
    {
        using var conn = _connectionFactory.CreateConnection();
        await conn.ExecuteAsync(@"
            UPDATE ColonySettings SET
                DirectBonusGrains = @DirectBonusGrains,
                CashbackToGrainMultiplier = @CashbackToGrainMultiplier,
                MinimumWithdrawalInr = @MinimumWithdrawalInr,
                RegistrationsOpen = @RegistrationsOpen,
                RequireReferralCode = @RequireReferralCode
            WHERE Id = 1;
        ", new
        {
            settings.DirectBonusGrains,
            CashbackToGrainMultiplier = Convert.ToDouble(settings.CashbackToGrainMultiplier),
            MinimumWithdrawalInr = Convert.ToDouble(settings.MinimumWithdrawalInr),
            RegistrationsOpen = settings.RegistrationsOpen ? 1 : 0,
            RequireReferralCode = settings.RequireReferralCode ? 1 : 0
        });

        return await GetColonySettingsAsync();
    }

    private static async Task<IEnumerable<WithdrawalAuditLog>> LoadAuditLogsInternalAsync(IDbConnection conn, Guid withdrawalId)
    {
        var rows = await conn.QueryAsync<WithdrawalAuditDbModel>(
            "SELECT * FROM WithdrawalAuditLogs WHERE WithdrawalId = @Id ORDER BY CreatedAtUtc ASC;",
            new { Id = withdrawalId.ToString() }
        );
        return rows.Select(MapAuditLog);
    }

    private static async Task ExecuteCommitAsync(IDbConnection conn)
    {
        if (conn is SqliteConnection sqliteConn)
            await sqliteConn.ExecuteAsync("COMMIT;");
    }

    private static async Task ExecuteRollbackAsync(IDbConnection conn)
    {
        try
        {
            if (conn is SqliteConnection sqliteConn)
                await sqliteConn.ExecuteAsync("ROLLBACK;");
        }
        catch
        {
            // Ignore rollback errors if transaction wasn't active
        }
    }

    private static string NormalizePhoneDigits(string phone)
    {
        var digits = new string((phone ?? string.Empty).Where(char.IsDigit).ToArray());
        if (digits.Length > 10 && digits.StartsWith("91"))
        {
            digits = digits[2..];
        }
        return digits;
    }

    private static WithdrawalRequest MapWithdrawal(WithdrawalDbModel r) => new()
    {
        Id = Guid.Parse(r.Id),
        ReferenceCode = r.ReferenceCode,
        IdempotencyKey = r.IdempotencyKey,
        UserId = Guid.Parse(r.UserId),
        UserEmail = r.UserEmail,
        UserName = r.UserName,
        Amount = Convert.ToDecimal(r.Amount),
        UpiId = r.UpiId,
        Status = (WithdrawalStatus)r.Status,
        UtrNumber = r.UtrNumber,
        AdminNote = r.AdminNote,
        ReviewedByName = r.ReviewedByName,
        ReviewedByEmail = r.ReviewedByEmail,
        ProcessedAt = DateTime.TryParse(r.ProcessedAtUtc, out var p) ? p : null,
        PaidAtUtc = DateTime.TryParse(r.PaidAtUtc, out var paid) ? paid : null,
        CreatedAtUtc = DateTime.TryParse(r.CreatedAtUtc, out var c) ? c : DateTime.UtcNow
    };

    private static WithdrawalAuditLog MapAuditLog(WithdrawalAuditDbModel r) => new()
    {
        Id = Guid.Parse(r.Id),
        WithdrawalId = Guid.Parse(r.WithdrawalId),
        Status = r.Status,
        ActorUserId = Guid.TryParse(r.ActorUserId, out var aid) ? aid : null,
        ActorName = r.ActorName,
        ActorRole = r.ActorRole,
        Note = r.Note,
        PayoutReference = r.PayoutReference,
        CreatedAtUtc = DateTime.TryParse(r.CreatedAtUtc, out var dt) ? dt : DateTime.UtcNow
    };

    private static PartnerMerchant MapMerchant(MerchantDbModel r) => new()
    {
        Id = Guid.Parse(r.Id),
        Name = r.Name,
        Category = r.Category,
        CashbackRate = Convert.ToDecimal(r.CashbackRate),
        Logo = r.Logo,
        RedirectUrl = r.RedirectUrl,
        TrackingTimeline = r.TrackingTimeline,
        Exclusions = r.Exclusions,
        IsActive = r.IsActive == 1,
        TotalClicks = r.TotalClicks,
        CreatedAtUtc = DateTime.TryParse(r.CreatedAtUtc, out var dt) ? dt : DateTime.UtcNow
    };

    private static User MapToEntity(UserDbModel r) => new()
    {
        Id = Guid.Parse(r.Id),
        Email = r.Email,
        PhoneNumber = r.PhoneNumber ?? string.Empty,
        PasswordHash = r.PasswordHash,
        FirstName = r.FirstName,
        LastName = r.LastName,
        Role = (UserRole)r.Role,
        IsActive = r.IsActive == 1,
        ReferralCode = r.ReferralCode,
        ReferredBy = r.ReferredBy,
        GrainsBalance = r.GrainsBalance,
        CashbackBalance = Convert.ToDecimal(r.CashbackBalance),
        UpiId = r.UpiId,
        DirectAntsCount = r.DirectAntsCount,
        ActiveBranchDepth = r.ActiveBranchDepth,
        CreatedAtUtc = DateTime.TryParse(r.CreatedAtUtc, out var dt) ? dt : DateTime.UtcNow
    };

    private class TransactionDbModel
    {
        public string Id { get; set; } = string.Empty;
        public string UserId { get; set; } = string.Empty;
        public string Description { get; set; } = string.Empty;
        public string Category { get; set; } = string.Empty;
        public double Amount { get; set; }
        public int IsGrains { get; set; }
        public int IsNegative { get; set; }
        public string Status { get; set; } = string.Empty;
        public string? ReferenceKey { get; set; }
        public string CreatedAtUtc { get; set; } = string.Empty;
    }

    private class PostbackDbModel
    {
        public string Id { get; set; } = string.Empty;
        public string OrderId { get; set; } = string.Empty;
        public string UserId { get; set; } = string.Empty;
        public string UserEmail { get; set; } = string.Empty;
        public string MerchantName { get; set; } = string.Empty;
        public double OrderAmount { get; set; }
        public double CashbackRate { get; set; }
        public double CashbackAmount { get; set; }
        public string Status { get; set; } = string.Empty;
        public string? ExternalNetwork { get; set; }
        public string CreatedAtUtc { get; set; } = string.Empty;
    }

    private class WithdrawalDbModel
    {
        public string Id { get; set; } = string.Empty;
        public string ReferenceCode { get; set; } = string.Empty;
        public string IdempotencyKey { get; set; } = string.Empty;
        public string UserId { get; set; } = string.Empty;
        public string UserEmail { get; set; } = string.Empty;
        public string UserName { get; set; } = string.Empty;
        public double Amount { get; set; }
        public string UpiId { get; set; } = string.Empty;
        public int Status { get; set; }
        public string? UtrNumber { get; set; }
        public string? AdminNote { get; set; }
        public string? ReviewedByName { get; set; }
        public string? ReviewedByEmail { get; set; }
        public string? ProcessedAtUtc { get; set; }
        public string? PaidAtUtc { get; set; }
        public string CreatedAtUtc { get; set; } = string.Empty;
    }

    private class WithdrawalAuditDbModel
    {
        public string Id { get; set; } = string.Empty;
        public string WithdrawalId { get; set; } = string.Empty;
        public string Status { get; set; } = string.Empty;
        public string? ActorUserId { get; set; }
        public string ActorName { get; set; } = string.Empty;
        public string ActorRole { get; set; } = string.Empty;
        public string? Note { get; set; }
        public string? PayoutReference { get; set; }
        public string CreatedAtUtc { get; set; } = string.Empty;
    }

    private class MerchantDbModel
    {
        public string Id { get; set; } = string.Empty;
        public string Name { get; set; } = string.Empty;
        public string Category { get; set; } = string.Empty;
        public double CashbackRate { get; set; }
        public string Logo { get; set; } = string.Empty;
        public string RedirectUrl { get; set; } = string.Empty;
        public string? TrackingTimeline { get; set; }
        public string? Exclusions { get; set; }
        public int IsActive { get; set; }
        public int TotalClicks { get; set; }
        public string CreatedAtUtc { get; set; } = string.Empty;
    }

    private class SettingsDbModel
    {
        public int Id { get; set; }
        public int EntryFeeGrains { get; set; }
        public int DirectBonusGrains { get; set; }
        public int LevelExpansionMultiplier { get; set; }
        public int MaxLevelsPerBranch { get; set; }
        public double GrainToInrRatio { get; set; }
        public double CashbackToGrainMultiplier { get; set; }
        public double MinimumWithdrawalInr { get; set; }
        public int RegistrationsOpen { get; set; }
        public int RequireReferralCode { get; set; }
    }

    private class UserDbModel
    {
        public string Id { get; set; } = string.Empty;
        public string Email { get; set; } = string.Empty;
        public string PhoneNumber { get; set; } = string.Empty;
        public string PasswordHash { get; set; } = string.Empty;
        public string FirstName { get; set; } = string.Empty;
        public string LastName { get; set; } = string.Empty;
        public int Role { get; set; }
        public int IsActive { get; set; }
        public string ReferralCode { get; set; } = string.Empty;
        public string? ReferredBy { get; set; }
        public long GrainsBalance { get; set; }
        public double CashbackBalance { get; set; }
        public string? UpiId { get; set; }
        public int DirectAntsCount { get; set; }
        public int ActiveBranchDepth { get; set; }
        public string CreatedAtUtc { get; set; } = string.Empty;
        public string? UpdatedAtUtc { get; set; }
    }
}
