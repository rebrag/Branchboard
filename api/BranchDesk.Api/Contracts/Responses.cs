using BranchDesk.Api.Domain;

namespace BranchDesk.Api.Contracts;

public sealed record PagedResult<T>(IReadOnlyList<T> Items, int Page, int PageSize, int TotalCount, int TotalPages);

public sealed record CustomerSummaryDto(
    int Id,
    string FirstName,
    string LastName,
    string Email,
    string Phone,
    CustomerSegment Segment,
    DateOnly CustomerSince,
    int AccountCount,
    int OpenTaskCount);

public sealed record CustomerDetailDto(
    int Id,
    string FirstName,
    string LastName,
    string Email,
    string Phone,
    string Address,
    DateOnly DateOfBirth,
    DateOnly CustomerSince,
    string MaskedSsn,
    CustomerSegment Segment,
    IReadOnlyList<AccountDto> Accounts,
    IReadOnlyList<InteractionDto> Interactions,
    IReadOnlyList<FollowUpTaskDto> Tasks);

public sealed record AccountDto(
    int Id,
    int CustomerId,
    AccountType Type,
    string Nickname,
    string MaskedNumber,
    decimal Balance,
    DateTime OpenedAt,
    AccountStatus Status,
    AccountOwnership Ownership,
    string? JointOwnerName,
    int? TermMonths);

public sealed record InteractionDto(
    int Id,
    int CustomerId,
    InteractionType Type,
    string Summary,
    string CreatedBy,
    DateTime CreatedAt);

public sealed record FollowUpTaskDto(
    int Id,
    int CustomerId,
    string Title,
    DateOnly DueDate,
    FollowUpStatus Status,
    DateTime CreatedAt);

/// <summary>Result of the account-opening submission.</summary>
/// <param name="Account">The newly opened account.</param>
/// <param name="Interaction">The timeline entry recorded for the opening.</param>
/// <param name="FundingAccount">The debited account when funded by transfer; otherwise null.</param>
public sealed record OpenAccountResponse(AccountDto Account, InteractionDto Interaction, AccountDto? FundingAccount);

public sealed record DashboardTaskDto(
    int Id,
    int CustomerId,
    string CustomerName,
    string Title,
    DateOnly DueDate,
    FollowUpStatus Status,
    DateTime CreatedAt);

public sealed record DashboardAccountDto(
    int Id,
    int CustomerId,
    string CustomerName,
    AccountType Type,
    string Nickname,
    string MaskedNumber,
    decimal Balance,
    DateTime OpenedAt,
    AccountOwnership Ownership,
    int? TermMonths);

public sealed record DashboardCountsDto(
    int Customers,
    int OpenTasks,
    int TasksDueToday,
    int OverdueTasks,
    int AccountsOpenedLast7Days,
    decimal TotalDeposits);

/// <param name="BusinessDate">The branch's current business date, which defines "today".</param>
public sealed record DashboardDto(
    DateOnly BusinessDate,
    DashboardCountsDto Counts,
    IReadOnlyList<DashboardTaskDto> TasksDueToday,
    IReadOnlyList<DashboardTaskDto> OverdueTasks,
    IReadOnlyList<DashboardAccountDto> RecentAccounts);

public sealed record DemoResetResponse(DateTime ResetAt, int Customers, int Accounts, int Interactions, int Tasks);

public sealed record HealthResponse(string Status, DateTime Time);
