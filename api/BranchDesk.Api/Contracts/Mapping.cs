using BranchDesk.Api.Domain;

namespace BranchDesk.Api.Contracts;

public static class Mapping
{
    public static AccountDto ToDto(this Account account) => new(
        account.Id,
        account.CustomerId,
        account.Type,
        account.Nickname,
        account.MaskedNumber,
        account.Balance,
        account.OpenedAt,
        account.Status,
        account.Ownership,
        account.JointOwnerName,
        account.TermMonths);

    public static InteractionDto ToDto(this Interaction interaction) => new(
        interaction.Id,
        interaction.CustomerId,
        interaction.Type,
        interaction.Summary,
        interaction.CreatedBy,
        interaction.CreatedAt);

    public static FollowUpTaskDto ToDto(this FollowUpTask task) => new(
        task.Id,
        task.CustomerId,
        task.Title,
        task.DueDate,
        task.Status,
        task.CreatedAt);

    /// <summary>
    /// Maps a fully loaded customer. Ordering is part of the contract: open accounts first
    /// (newest first), interactions newest first, open tasks by due date ahead of done tasks.
    /// </summary>
    public static CustomerDetailDto ToDetailDto(this Customer customer) => new(
        customer.Id,
        customer.FirstName,
        customer.LastName,
        customer.Email,
        customer.Phone,
        customer.Address,
        customer.DateOfBirth,
        customer.CustomerSince,
        customer.MaskedSsn,
        customer.Segment,
        customer.Accounts
            .OrderBy(a => a.Status)
            .ThenByDescending(a => a.OpenedAt)
            .ThenByDescending(a => a.Id)
            .Select(a => a.ToDto())
            .ToList(),
        customer.Interactions
            .OrderByDescending(i => i.CreatedAt)
            .ThenByDescending(i => i.Id)
            .Select(i => i.ToDto())
            .ToList(),
        customer.Tasks
            .OrderBy(t => t.Status)
            .ThenBy(t => t.Status == FollowUpStatus.Open ? t.DueDate.DayNumber : -t.DueDate.DayNumber)
            .ThenBy(t => t.Id)
            .Select(t => t.ToDto())
            .ToList());
}
