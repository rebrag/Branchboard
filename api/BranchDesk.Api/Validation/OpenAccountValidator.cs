using System.Text.RegularExpressions;
using BranchDesk.Api.Contracts;
using BranchDesk.Api.Domain;

namespace BranchDesk.Api.Validation;

/// <summary>A validated, strongly typed account application. Only produced when validation passes.</summary>
public sealed record AccountApplication(
    AccountType Type,
    int? TermMonths,
    string Nickname,
    IdType IdType,
    AccountOwnership Ownership,
    string? JointOwnerName,
    OwnerRelationship? JointOwnerRelationship,
    decimal OpeningDeposit,
    FundingSource FundingSource,
    Account? FundingAccount);

public sealed record OpenAccountValidationResult(ValidationErrors Errors, AccountApplication? Application)
{
    public bool IsValid => Application is not null;
}

/// <summary>
/// Server-side rules for the account-opening submission. The wizard validates each step in the
/// browser for a good experience; this is the check that actually protects the data. It is a
/// pure function of the request and the customer's existing accounts, which keeps it unit-testable.
/// </summary>
public static partial class OpenAccountValidator
{
    public const int MaximumJointOwnerNameLength = 100;

    public static OpenAccountValidationResult Validate(
        OpenAccountRequest request,
        IReadOnlyCollection<Account> customerAccounts)
    {
        var errors = new ValidationErrors();

        var productValid = ValidateProduct(request, errors, out var type, out var termMonths, out var nickname);
        var idType = ValidateIdentity(request.Identity, errors);
        ValidateOwnership(request, errors, out var ownership, out var jointOwnerName, out var relationship);
        ValidateDisclosures(request.Disclosures, errors);
        var deposit = ValidateDeposit(request.OpeningDeposit, productValid ? type : null, errors);
        ValidateFunding(request, customerAccounts, deposit, errors, out var fundingSource, out var fundingAccount);

        if (!errors.IsEmpty)
        {
            return new OpenAccountValidationResult(errors, null);
        }

        return new OpenAccountValidationResult(
            errors,
            new AccountApplication(
                type,
                termMonths,
                nickname ?? ProductRules.DefaultNickname(type, termMonths),
                idType!.Value,
                ownership,
                jointOwnerName,
                relationship,
                deposit!.Value,
                fundingSource,
                fundingAccount));
    }

    private static bool ValidateProduct(
        OpenAccountRequest request,
        ValidationErrors errors,
        out AccountType type,
        out int? termMonths,
        out string? nickname)
    {
        termMonths = null;
        nickname = null;

        var typeValid = EnumParser.TryParse(request.ProductType, out type);
        if (!typeValid)
        {
            errors.Add("productType", $"Product must be one of: {EnumParser.Options<AccountType>()}.");
        }
        else if (type == AccountType.CD)
        {
            if (request.TermMonths is null)
            {
                errors.Add("termMonths", "Select a term for the CD.");
            }
            else if (!ProductRules.CdTermsInMonths.Contains(request.TermMonths.Value))
            {
                errors.Add("termMonths", $"CD term must be {string.Join(", ", ProductRules.CdTermsInMonths)} months.");
            }
            else
            {
                termMonths = request.TermMonths;
            }
        }
        else if (request.TermMonths is not null)
        {
            errors.Add("termMonths", "A term only applies to CD accounts.");
        }

        var trimmed = request.Nickname?.Trim();
        if (!string.IsNullOrEmpty(trimmed))
        {
            if (trimmed.Length > ProductRules.MaximumNicknameLength)
            {
                errors.Add("nickname", $"Nickname must be {ProductRules.MaximumNicknameLength} characters or fewer.");
            }
            else
            {
                nickname = trimmed;
            }
        }

        return typeValid;
    }

    private static IdType? ValidateIdentity(IdentityCheckRequest? identity, ValidationErrors errors)
    {
        if (identity is null)
        {
            errors.Add("identity", "Identity check is required.");
            return null;
        }

        if (!identity.GovernmentIdVerified)
        {
            errors.Add("identity.governmentIdVerified", "Confirm the government-issued ID was verified.");
        }

        if (!identity.AddressVerified)
        {
            errors.Add("identity.addressVerified", "Confirm the customer's address was verified.");
        }

        if (!identity.OfacCheckPassed)
        {
            errors.Add("identity.ofacCheckPassed", "The OFAC check must pass before an account can be opened.");
        }

        if (identity.IdLast4 is null || !IdLast4Pattern().IsMatch(identity.IdLast4))
        {
            errors.Add("identity.idLast4", "Enter the last 4 characters of the ID number (letters and digits only).");
        }

        if (!EnumParser.TryParse<IdType>(identity.IdType, out var idType))
        {
            errors.Add("identity.idType", $"ID type must be one of: {EnumParser.Options<IdType>()}.");
            return null;
        }

        return idType;
    }

    private static void ValidateOwnership(
        OpenAccountRequest request,
        ValidationErrors errors,
        out AccountOwnership ownership,
        out string? jointOwnerName,
        out OwnerRelationship? relationship)
    {
        jointOwnerName = null;
        relationship = null;

        if (!EnumParser.TryParse(request.Ownership, out ownership))
        {
            errors.Add("ownership", $"Ownership must be one of: {EnumParser.Options<AccountOwnership>()}.");
            return;
        }

        if (ownership != AccountOwnership.Joint)
        {
            return;
        }

        var name = request.JointOwnerName?.Trim() ?? string.Empty;
        if (name.Length < 2)
        {
            errors.Add("jointOwnerName", "Enter the joint owner's full name.");
        }
        else if (name.Length > MaximumJointOwnerNameLength)
        {
            errors.Add("jointOwnerName", $"Joint owner name must be {MaximumJointOwnerNameLength} characters or fewer.");
        }
        else
        {
            jointOwnerName = name;
        }

        if (EnumParser.TryParse<OwnerRelationship>(request.JointOwnerRelationship, out var parsed))
        {
            relationship = parsed;
        }
        else
        {
            errors.Add(
                "jointOwnerRelationship",
                $"Relationship must be one of: {EnumParser.Options<OwnerRelationship>()}.");
        }
    }

    private static void ValidateDisclosures(DisclosureAcknowledgmentsRequest? disclosures, ValidationErrors errors)
    {
        if (disclosures is null)
        {
            errors.Add("disclosures", "Disclosure acknowledgments are required.");
            return;
        }

        if (!disclosures.AccountAgreement)
        {
            errors.Add("disclosures.accountAgreement", "The Deposit Account Agreement must be acknowledged.");
        }

        if (!disclosures.FeeSchedule)
        {
            errors.Add("disclosures.feeSchedule", "The Fee Schedule and rate disclosure must be acknowledged.");
        }

        if (!disclosures.PrivacyNotice)
        {
            errors.Add("disclosures.privacyNotice", "The Privacy Notice must be acknowledged.");
        }
    }

    private static decimal? ValidateDeposit(decimal? openingDeposit, AccountType? type, ValidationErrors errors)
    {
        if (openingDeposit is not { } amount)
        {
            errors.Add("openingDeposit", "Opening deposit is required.");
            return null;
        }

        if (decimal.Round(amount, 2) != amount)
        {
            errors.Add("openingDeposit", "Opening deposit cannot have more than two decimal places.");
            return null;
        }

        if (amount > ProductRules.MaximumOpeningDeposit)
        {
            errors.Add(
                "openingDeposit",
                $"Opening deposit cannot exceed {ProductRules.FormatCurrency(ProductRules.MaximumOpeningDeposit)}.");
            return null;
        }

        if (type is { } accountType)
        {
            var minimum = ProductRules.MinimumOpeningDeposit(accountType);
            if (amount < minimum)
            {
                errors.Add(
                    "openingDeposit",
                    $"Minimum opening deposit for {accountType} is {ProductRules.FormatCurrency(minimum)}.");
                return null;
            }
        }
        else if (amount <= 0)
        {
            errors.Add("openingDeposit", "Opening deposit must be greater than zero.");
            return null;
        }

        return amount;
    }

    private static void ValidateFunding(
        OpenAccountRequest request,
        IReadOnlyCollection<Account> customerAccounts,
        decimal? deposit,
        ValidationErrors errors,
        out FundingSource fundingSource,
        out Account? fundingAccount)
    {
        fundingAccount = null;

        if (!EnumParser.TryParse(request.FundingSource, out fundingSource))
        {
            errors.Add("fundingSource", $"Funding source must be one of: {EnumParser.Options<FundingSource>()}.");
            return;
        }

        if (fundingSource != FundingSource.Transfer)
        {
            return;
        }

        if (request.FundingAccountId is not { } fundingAccountId)
        {
            errors.Add("fundingAccountId", "Select the account to transfer from.");
            return;
        }

        // Looked up within this customer's accounts only: an id belonging to someone else is
        // indistinguishable from one that does not exist.
        var account = customerAccounts.FirstOrDefault(a => a.Id == fundingAccountId);
        if (account is null)
        {
            errors.Add("fundingAccountId", "The funding account was not found for this customer.");
            return;
        }

        if (!ProductRules.CanFundTransfers(account))
        {
            errors.Add("fundingAccountId", "Transfers must come from an active checking or savings account.");
            return;
        }

        if (deposit is { } amount && account.Balance < amount)
        {
            errors.Add(
                "fundingAccountId",
                $"{account.Nickname} has {ProductRules.FormatCurrency(account.Balance)} available, which does not cover the opening deposit.");
            return;
        }

        fundingAccount = account;
    }

    [GeneratedRegex("^[A-Za-z0-9]{4}$")]
    private static partial Regex IdLast4Pattern();
}
