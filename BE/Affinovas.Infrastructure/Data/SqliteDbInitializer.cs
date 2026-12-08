using System.Data;
using Dapper;
using Affinovas.Application.Common.Interfaces;
using Affinovas.Domain.Entities;
using Affinovas.Domain.Enums;

namespace Affinovas.Infrastructure.Data;

public class SqliteDbInitializer
{
    private readonly ISqlConnectionFactory _connectionFactory;
    private readonly IPasswordHasher _passwordHasher;

    public SqliteDbInitializer(ISqlConnectionFactory connectionFactory, IPasswordHasher passwordHasher)
    {
        _connectionFactory = connectionFactory;
        _passwordHasher = passwordHasher;
    }

    public void Initialize()
    {
        using var conn = _connectionFactory.CreateConnection();

        conn.Execute(@"
            CREATE TABLE IF NOT EXISTS Users (
                Id TEXT PRIMARY KEY,
                Email TEXT NOT NULL UNIQUE COLLATE NOCASE,
                PhoneNumber TEXT NOT NULL DEFAULT '',
                PasswordHash TEXT NOT NULL,
                FirstName TEXT NOT NULL,
                LastName TEXT NOT NULL,
                Role INTEGER NOT NULL,
                IsActive INTEGER NOT NULL DEFAULT 1,
                ReferralCode TEXT NOT NULL UNIQUE,
                ReferredBy TEXT,
                GrainsBalance INTEGER NOT NULL DEFAULT 0,
                CashbackBalance REAL NOT NULL DEFAULT 0,
                UpiId TEXT,
                DirectAntsCount INTEGER NOT NULL DEFAULT 0,
                ActiveBranchDepth INTEGER NOT NULL DEFAULT 1,
                CreatedAtUtc TEXT NOT NULL,
                UpdatedAtUtc TEXT
            );

            CREATE TABLE IF NOT EXISTS OtpVerifications (
                Id TEXT PRIMARY KEY,
                PhoneNumber TEXT NOT NULL,
                OtpCode TEXT NOT NULL,
                ExpiresAtUtc TEXT NOT NULL,
                IsUsed INTEGER NOT NULL DEFAULT 0,
                CreatedAtUtc TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS ColonyTransactions (
                Id TEXT PRIMARY KEY,
                UserId TEXT NOT NULL,
                Description TEXT NOT NULL,
                Category TEXT NOT NULL,
                Amount REAL NOT NULL,
                IsGrains INTEGER NOT NULL DEFAULT 1,
                IsNegative INTEGER NOT NULL DEFAULT 0,
                Status TEXT NOT NULL DEFAULT 'Settled',
                ReferenceKey TEXT,
                CreatedAtUtc TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS CashbackPostbacks (
                Id TEXT PRIMARY KEY,
                OrderId TEXT NOT NULL,
                UserId TEXT NOT NULL,
                UserEmail TEXT NOT NULL DEFAULT '',
                MerchantName TEXT NOT NULL,
                OrderAmount REAL NOT NULL,
                CashbackRate REAL NOT NULL,
                CashbackAmount REAL NOT NULL,
                Status TEXT NOT NULL DEFAULT 'Pending',
                ExternalNetwork TEXT,
                CreatedAtUtc TEXT NOT NULL,
                SettledAtUtc TEXT
            );

            CREATE TABLE IF NOT EXISTS WithdrawalRequests (
                Id TEXT PRIMARY KEY,
                ReferenceCode TEXT NOT NULL UNIQUE,
                IdempotencyKey TEXT NOT NULL UNIQUE,
                UserId TEXT NOT NULL,
                UserEmail TEXT NOT NULL DEFAULT '',
                UserName TEXT NOT NULL DEFAULT '',
                Amount REAL NOT NULL,
                UpiId TEXT NOT NULL,
                Status INTEGER NOT NULL DEFAULT 1,
                UtrNumber TEXT,
                AdminNote TEXT,
                ReviewedByName TEXT,
                ReviewedByEmail TEXT,
                ProcessedAtUtc TEXT,
                PaidAtUtc TEXT,
                CreatedAtUtc TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS WithdrawalAuditLogs (
                Id TEXT PRIMARY KEY,
                WithdrawalId TEXT NOT NULL,
                Status TEXT NOT NULL,
                ActorUserId TEXT,
                ActorName TEXT NOT NULL,
                ActorRole TEXT NOT NULL,
                Note TEXT,
                PayoutReference TEXT,
                CreatedAtUtc TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS PartnerMerchants (
                Id TEXT PRIMARY KEY,
                Name TEXT NOT NULL,
                Category TEXT NOT NULL,
                CashbackRate REAL NOT NULL,
                Logo TEXT NOT NULL DEFAULT '🛍️',
                RedirectUrl TEXT NOT NULL DEFAULT '',
                TrackingTimeline TEXT,
                Exclusions TEXT,
                IsActive INTEGER NOT NULL DEFAULT 1,
                TotalClicks INTEGER NOT NULL DEFAULT 0,
                CreatedAtUtc TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS ColonySettings (
                Id INTEGER PRIMARY KEY CHECK (Id = 1),
                EntryFeeGrains INTEGER NOT NULL DEFAULT 123,
                DirectBonusGrains INTEGER NOT NULL DEFAULT 20,
                LevelExpansionMultiplier INTEGER NOT NULL DEFAULT 5,
                MaxLevelsPerBranch INTEGER NOT NULL DEFAULT 10,
                GrainToInrRatio REAL NOT NULL DEFAULT 1.0,
                CashbackToGrainMultiplier REAL NOT NULL DEFAULT 1.5,
                MinimumWithdrawalInr REAL NOT NULL DEFAULT 50.0,
                RegistrationsOpen INTEGER NOT NULL DEFAULT 1,
                RequireReferralCode INTEGER NOT NULL DEFAULT 0
            );

            CREATE INDEX IF NOT EXISTS IX_Users_ReferralCode ON Users(ReferralCode);
            CREATE INDEX IF NOT EXISTS IX_Users_ReferredBy ON Users(ReferredBy);
            CREATE INDEX IF NOT EXISTS IX_Transactions_UserId ON ColonyTransactions(UserId);
            CREATE INDEX IF NOT EXISTS IX_Postbacks_OrderId ON CashbackPostbacks(OrderId);
            CREATE INDEX IF NOT EXISTS IX_Withdrawals_UserId ON WithdrawalRequests(UserId);
            CREATE INDEX IF NOT EXISTS IX_Withdrawals_Status ON WithdrawalRequests(Status);
            CREATE INDEX IF NOT EXISTS IX_WithdrawalAuditLogs_WithdrawalId ON WithdrawalAuditLogs(WithdrawalId);
        ");

        // Additive migrations for existing SQLite databases (preserves all existing member data)
        TryAddColumn(conn, "ALTER TABLE Users ADD COLUMN PhoneNumber TEXT NOT NULL DEFAULT '';");
        TryAddColumn(conn, "ALTER TABLE ColonyTransactions ADD COLUMN ReferenceKey TEXT;");

        // Align legacy seeded root admin row where UserRole.Admin was previously enum value 2
        conn.Execute("UPDATE Users SET Role = 0 WHERE Email = 'admin@affinovas.com' COLLATE NOCASE AND Role = 2;");

        // Seed Master Admin only if Users table is empty
        var userCount = conn.ExecuteScalar<int>("SELECT COUNT(1) FROM Users;");
        if (userCount == 0)
        {
            var adminUser = new User
            {
                Id = Guid.Parse("11111111-1111-1111-1111-111111111111"),
                Email = "admin@affinovas.com",
                PhoneNumber = "9999999999",
                PasswordHash = _passwordHasher.HashPassword("admin123"),
                FirstName = "Affinovas",
                LastName = "Admin",
                Role = UserRole.SuperAdmin,
                ReferralCode = "AFF-ADMIN",
                GrainsBalance = 0,
                CashbackBalance = 0.00m,
                UpiId = "treasury@affinovas",
                DirectAntsCount = 0,
                ActiveBranchDepth = 1,
                IsActive = true,
                CreatedAtUtc = DateTime.UtcNow
            };

            InsertUser(conn, adminUser);
        }

        // Seed ColonySettings row if empty
        var settingsCount = conn.ExecuteScalar<int>("SELECT COUNT(1) FROM ColonySettings;");
        if (settingsCount == 0)
        {
            conn.Execute(@"
                INSERT INTO ColonySettings (
                    Id, EntryFeeGrains, DirectBonusGrains, LevelExpansionMultiplier,
                    MaxLevelsPerBranch, GrainToInrRatio, CashbackToGrainMultiplier,
                    MinimumWithdrawalInr, RegistrationsOpen, RequireReferralCode
                ) VALUES (1, 123, 20, 5, 10, 1.0, 1.5, 50.0, 1, 0);
            ");
        }

        // Seed default PartnerMerchants only if empty (do NOT invent tracking timelines or exclusions)
        var merchantCount = conn.ExecuteScalar<int>("SELECT COUNT(1) FROM PartnerMerchants;");
        if (merchantCount == 0)
        {
            var now = DateTime.UtcNow.ToString("o");
            var defaults = new[]
            {
                new { Id = "20000000-0000-0000-0000-000000000001", Name = "Flipkart", Category = "Electronics & Fashion", Rate = 8.5, Logo = "🛒", Url = "https://flipkart.com" },
                new { Id = "20000000-0000-0000-0000-000000000002", Name = "Amazon", Category = "All Categories", Rate = 7.0, Logo = "📦", Url = "https://amazon.in" },
                new { Id = "20000000-0000-0000-0000-000000000003", Name = "Myntra", Category = "Fashion & Lifestyle", Rate = 10.0, Logo = "👗", Url = "https://myntra.com" },
                new { Id = "20000000-0000-0000-0000-000000000004", Name = "Swiggy & Instamart", Category = "Food & Grocery", Rate = 5.0, Logo = "🍔", Url = "https://swiggy.com" },
                new { Id = "20000000-0000-0000-0000-000000000005", Name = "MakeMyTrip", Category = "Flights & Hotels", Rate = 12.0, Logo = "✈️", Url = "https://makemytrip.com" },
                new { Id = "20000000-0000-0000-0000-000000000006", Name = "Ajio", Category = "Trends & Luxury", Rate = 9.0, Logo = "✨", Url = "https://ajio.com" }
            };

            foreach (var m in defaults)
            {
                conn.Execute(@"
                    INSERT INTO PartnerMerchants (
                        Id, Name, Category, CashbackRate, Logo, RedirectUrl,
                        TrackingTimeline, Exclusions, IsActive, TotalClicks, CreatedAtUtc
                    ) VALUES (
                        @Id, @Name, @Category, @Rate, @Logo, @Url,
                        NULL, NULL, 1, 0, @Now
                    );
                ", new { m.Id, m.Name, m.Category, m.Rate, m.Logo, m.Url, Now = now });
            }
        }
    }

    private static void TryAddColumn(IDbConnection conn, string sql)
    {
        try
        {
            conn.Execute(sql);
        }
        catch
        {
            // Column already exists
        }
    }

    private static void InsertUser(IDbConnection conn, User u)
    {
        conn.Execute(@"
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
            Id = u.Id.ToString(),
            u.Email,
            u.PhoneNumber,
            u.PasswordHash,
            u.FirstName,
            u.LastName,
            Role = (int)u.Role,
            IsActive = u.IsActive ? 1 : 0,
            u.ReferralCode,
            u.ReferredBy,
            u.GrainsBalance,
            u.CashbackBalance,
            u.UpiId,
            u.DirectAntsCount,
            u.ActiveBranchDepth,
            CreatedAtUtc = u.CreatedAtUtc.ToString("o")
        });
    }
}
