using BranchDesk.Api.Contracts;
using BranchDesk.Api.Data;
using BranchDesk.Api.Domain;
using BranchDesk.Api.Infrastructure;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.EntityFrameworkCore;

namespace BranchDesk.Api.Endpoints;

internal static class DashboardEndpoints
{
    public const int RecentAccountDays = 7;
    private const int MaximumListLength = 50;

    public static RouteGroupBuilder MapDashboardEndpoints(this RouteGroupBuilder api)
    {
        api.MapGet("/dashboard", GetDashboard)
            .WithTags("Dashboard")
            .WithName("GetDashboard")
            .WithSummary("Today view: tasks due today, overdue tasks, accounts opened in the last 7 days, and counts.");

        return api;
    }

    private static async Task<Ok<DashboardDto>> GetDashboard(
        BranchDeskDbContext db,
        BranchClock clock,
        CancellationToken cancellationToken)
    {
        var today = clock.Today;
        var recentSince = clock.UtcNow.AddDays(-RecentAccountDays);

        var openTasks = db.FollowUpTasks.AsNoTracking().Where(t => t.Status == FollowUpStatus.Open);

        var tasksDueToday = await openTasks
            .Where(t => t.DueDate == today)
            .OrderBy(t => t.CreatedAt)
            .ThenBy(t => t.Id)
            .Take(MaximumListLength)
            .Select(t => new DashboardTaskDto(
                t.Id,
                t.CustomerId,
                t.Customer!.FirstName + " " + t.Customer.LastName,
                t.Title,
                t.DueDate,
                t.Status,
                t.CreatedAt))
            .ToListAsync(cancellationToken);

        var overdueTasks = await openTasks
            .Where(t => t.DueDate < today)
            .OrderBy(t => t.DueDate)
            .ThenBy(t => t.Id)
            .Take(MaximumListLength)
            .Select(t => new DashboardTaskDto(
                t.Id,
                t.CustomerId,
                t.Customer!.FirstName + " " + t.Customer.LastName,
                t.Title,
                t.DueDate,
                t.Status,
                t.CreatedAt))
            .ToListAsync(cancellationToken);

        var recentAccounts = await db.Accounts
            .AsNoTracking()
            .Where(a => a.OpenedAt >= recentSince)
            .OrderByDescending(a => a.OpenedAt)
            .ThenByDescending(a => a.Id)
            .Take(MaximumListLength)
            .Select(a => new DashboardAccountDto(
                a.Id,
                a.CustomerId,
                a.Customer!.FirstName + " " + a.Customer.LastName,
                a.Type,
                a.Nickname,
                a.MaskedNumber,
                a.Balance,
                a.OpenedAt,
                a.Ownership,
                a.TermMonths))
            .ToListAsync(cancellationToken);

        // SQLite stores decimals as text and cannot SUM them, so total the balances in memory.
        // That is fine at demo scale; on Azure SQL this becomes a single SumAsync.
        var balances = await db.Accounts
            .AsNoTracking()
            .Where(a => a.Status != AccountStatus.Closed)
            .Select(a => a.Balance)
            .ToListAsync(cancellationToken);

        var counts = new DashboardCountsDto(
            Customers: await db.Customers.CountAsync(cancellationToken),
            OpenTasks: await openTasks.CountAsync(cancellationToken),
            TasksDueToday: await openTasks.CountAsync(t => t.DueDate == today, cancellationToken),
            OverdueTasks: await openTasks.CountAsync(t => t.DueDate < today, cancellationToken),
            AccountsOpenedLast7Days: await db.Accounts.CountAsync(a => a.OpenedAt >= recentSince, cancellationToken),
            TotalDeposits: balances.Sum());

        return TypedResults.Ok(new DashboardDto(today, counts, tasksDueToday, overdueTasks, recentAccounts));
    }
}
