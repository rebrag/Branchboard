using System.Security.Cryptography;
using BranchDesk.Api.Contracts;
using BranchDesk.Api.Data;
using BranchDesk.Api.Domain;
using BranchDesk.Api.Infrastructure;
using BranchDesk.Api.Validation;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace BranchDesk.Api.Services;

public abstract record OpenAccountOutcome
{
    private OpenAccountOutcome()
    {
    }

    public sealed record Opened(OpenAccountResponse Response) : OpenAccountOutcome;

    public sealed record CustomerNotFound : OpenAccountOutcome;

    public sealed record Invalid(Dictionary<string, string[]> Errors) : OpenAccountOutcome;
}

/// <summary>
/// Opens an account: validates the application, creates the account, debits the funding
/// account for transfers, and records the timeline entry, all in one transaction.
/// </summary>
public sealed class AccountOpeningService(
    BranchDeskDbContext db,
    BranchClock clock,
    IOptions<BranchOptions> branchOptions,
    ILogger<AccountOpeningService> logger)
{
    public async Task<OpenAccountOutcome> OpenAsync(
        int customerId,
        OpenAccountRequest request,
        CancellationToken cancellationToken)
    {
        // Microsoft.Data.Sqlite opens write transactions with BEGIN IMMEDIATE, so the balance
        // check and the debit below cannot interleave with another opening on the same account.
        await using var transaction = await db.Database.BeginTransactionAsync(cancellationToken);

        var customer = await db.Customers
            .Include(c => c.Accounts)
            .FirstOrDefaultAsync(c => c.Id == customerId, cancellationToken);

        if (customer is null)
        {
            return new OpenAccountOutcome.CustomerNotFound();
        }

        var validation = OpenAccountValidator.Validate(request, customer.Accounts);
        if (validation.Application is not { } application)
        {
            return new OpenAccountOutcome.Invalid(validation.Errors.ToDictionary());
        }

        var now = clock.UtcNow;

        var account = new Account
        {
            CustomerId = customer.Id,
            Type = application.Type,
            Nickname = application.Nickname,
            MaskedNumber = $"****{RandomNumberGenerator.GetInt32(0, 10_000):D4}",
            Balance = application.OpeningDeposit,
            OpenedAt = now,
            Status = AccountStatus.Active,
            Ownership = application.Ownership,
            JointOwnerName = application.JointOwnerName,
            TermMonths = application.TermMonths,
        };

        var interaction = new Interaction
        {
            CustomerId = customer.Id,
            Type = InteractionType.BranchVisit,
            Summary = DescribeOpening(application),
            CreatedBy = branchOptions.Value.BankerName,
            CreatedAt = now,
        };

        if (application.FundingAccount is { } fundingAccount)
        {
            fundingAccount.Balance -= application.OpeningDeposit;
        }

        db.Accounts.Add(account);
        db.Interactions.Add(interaction);

        await db.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);

        logger.LogInformation(
            "Opened {AccountType} account {AccountId} for customer {CustomerId} funded by {FundingSource}.",
            account.Type,
            account.Id,
            customer.Id,
            application.FundingSource);

        return new OpenAccountOutcome.Opened(
            new OpenAccountResponse(account.ToDto(), interaction.ToDto(), application.FundingAccount?.ToDto()));
    }

    internal static string DescribeOpening(AccountApplication application)
    {
        var funding = application.FundingAccount is { } source
            ? $"transfer from {source.Nickname}"
            : "cash";

        var summary =
            $"Opened new {application.Type} account via Branch Desk. " +
            $"Opening deposit {ProductRules.FormatCurrency(application.OpeningDeposit)} ({funding}).";

        return application.TermMonths is { } term ? $"{summary} Term: {term} months." : summary;
    }
}
