using BranchDesk.Api.Domain;
using BranchDesk.Api.Infrastructure;
using Microsoft.EntityFrameworkCore;

namespace BranchDesk.Api.Data;

public sealed record SeedSummary(DateTime SeededAt, int Customers, int Accounts, int Interactions, int Tasks);

/// <summary>Creates the SQLite schema when missing and (re)loads the fictional demo data.</summary>
public sealed class DatabaseSeeder(BranchDeskDbContext db, BranchClock clock, ILogger<DatabaseSeeder> logger)
{
    // One reset at a time per process. SQLite allows a single writer, so queueing here gives
    // callers a clean wait instead of a "database is locked" failure.
    private static readonly SemaphoreSlim ResetLock = new(1, 1);

    /// <summary>
    /// Ensures the schema exists and the demo data is present. When
    /// <paramref name="reseedWhenStale"/> is set, data seeded on an earlier business day is
    /// replaced so "due today" and "opened this week" stay meaningful on a long-lived demo.
    /// </summary>
    public async Task InitializeAsync(bool reseedWhenStale, CancellationToken cancellationToken = default)
    {
        await db.Database.EnsureCreatedAsync(cancellationToken);

        // Rollback-journal mode: write-ahead logging needs shared memory, which network-backed
        // storage such as App Service's /home share does not reliably provide.
        await db.Database.ExecuteSqlRawAsync("PRAGMA journal_mode=DELETE;", cancellationToken);

        var state = await db.DemoState.AsNoTracking().FirstOrDefaultAsync(cancellationToken);
        var hasCustomers = await db.Customers.AnyAsync(cancellationToken);

        if (state is null || !hasCustomers)
        {
            logger.LogInformation("Database is empty. Seeding demo data.");
            await ResetAsync(cancellationToken);
        }
        else if (reseedWhenStale && state.SeededOn != clock.Today)
        {
            logger.LogInformation(
                "Demo data was seeded on {SeededOn}; refreshing it for business date {Today}.",
                state.SeededOn,
                clock.Today);
            await ResetAsync(cancellationToken);
        }
    }

    /// <summary>Deletes all data and reloads the seed file, relative to today's business date.</summary>
    public async Task<SeedSummary> ResetAsync(CancellationToken cancellationToken = default)
    {
        await ResetLock.WaitAsync(cancellationToken);
        try
        {
            var seed = SeedData.Load();
            var today = clock.Today;
            var now = clock.UtcNow;

            await using var transaction = await db.Database.BeginTransactionAsync(cancellationToken);

            await db.FollowUpTasks.ExecuteDeleteAsync(cancellationToken);
            await db.Interactions.ExecuteDeleteAsync(cancellationToken);
            await db.Accounts.ExecuteDeleteAsync(cancellationToken);
            await db.Customers.ExecuteDeleteAsync(cancellationToken);
            await db.DemoState.ExecuteDeleteAsync(cancellationToken);

            // Restart identity counters so customer 1 is always customer 1 after a reset.
            await db.Database.ExecuteSqlRawAsync("DELETE FROM sqlite_sequence;", cancellationToken);
            db.ChangeTracker.Clear();

            int customerId = 0, accountId = 0, interactionId = 0, taskId = 0;

            foreach (var seedCustomer in seed.Customers)
            {
                var customer = new Customer
                {
                    Id = ++customerId,
                    FirstName = seedCustomer.FirstName,
                    LastName = seedCustomer.LastName,
                    Email = seedCustomer.Email,
                    Phone = seedCustomer.Phone,
                    Address = seedCustomer.Address,
                    DateOfBirth = seedCustomer.DateOfBirth,
                    CustomerSince = seedCustomer.CustomerSince,
                    MaskedSsn = seedCustomer.MaskedSsn,
                    Segment = seedCustomer.Segment,
                };

                foreach (var account in seedCustomer.Accounts)
                {
                    customer.Accounts.Add(new Account
                    {
                        Id = ++accountId,
                        Type = account.Type,
                        Nickname = account.Nickname,
                        MaskedNumber = $"****{account.Last4}",
                        Balance = account.Balance,
                        OpenedAt = AtUtc(today, -account.OpenedDaysAgo, hour: 15, minute: 0),
                        Status = account.Status,
                        Ownership = account.Ownership,
                        JointOwnerName = account.JointOwnerName,
                        TermMonths = account.TermMonths,
                    });
                }

                foreach (var interaction in seedCustomer.Interactions)
                {
                    customer.Interactions.Add(new Interaction
                    {
                        Id = ++interactionId,
                        Type = interaction.Type,
                        Summary = interaction.Summary,
                        CreatedBy = interaction.CreatedBy,
                        CreatedAt = AtUtc(today, -interaction.DaysAgo, interaction.Hour, interaction.Minute),
                    });
                }

                foreach (var task in seedCustomer.Tasks)
                {
                    customer.Tasks.Add(new FollowUpTask
                    {
                        Id = ++taskId,
                        Title = task.Title,
                        DueDate = today.AddDays(task.DueInDays),
                        Status = task.Status,
                        CreatedAt = AtUtc(today, -task.CreatedDaysAgo, hour: 14, minute: 0),
                    });
                }

                db.Customers.Add(customer);
            }

            db.DemoState.Add(new DemoState { SeededOn = today, SeededAt = now });

            await db.SaveChangesAsync(cancellationToken);
            await transaction.CommitAsync(cancellationToken);
            db.ChangeTracker.Clear();

            logger.LogInformation(
                "Seeded {Customers} customers, {Accounts} accounts, {Interactions} interactions and {Tasks} tasks.",
                customerId,
                accountId,
                interactionId,
                taskId);

            return new SeedSummary(now, customerId, accountId, interactionId, taskId);
        }
        finally
        {
            ResetLock.Release();
        }
    }

    private static DateTime AtUtc(DateOnly today, int dayOffset, int hour, int minute) =>
        today.AddDays(dayOffset).ToDateTime(new TimeOnly(hour, minute), DateTimeKind.Utc);
}
