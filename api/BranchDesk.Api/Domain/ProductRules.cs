using System.Globalization;

namespace BranchDesk.Api.Domain;

/// <summary>
/// Product rules for account opening. The frontend mirrors these in
/// <c>web/src/domain/products.ts</c>; the server is the authority.
/// </summary>
public static class ProductRules
{
    /// <summary>Upper bound for a single in-branch opening deposit in this demo.</summary>
    public const decimal MaximumOpeningDeposit = 250_000m;

    public const int MaximumNicknameLength = 40;

    public static readonly IReadOnlyList<int> CdTermsInMonths = [6, 12, 24];

    private static readonly CultureInfo UsCulture = CultureInfo.GetCultureInfo("en-US");

    public static decimal MinimumOpeningDeposit(AccountType type) => type switch
    {
        AccountType.Checking => 25m,
        AccountType.Savings => 50m,
        AccountType.CD => 500m,
        _ => throw new ArgumentOutOfRangeException(nameof(type), type, "Unknown account type."),
    };

    public static string DefaultNickname(AccountType type, int? termMonths) => type switch
    {
        AccountType.Checking => "Everyday Checking",
        AccountType.Savings => "Statement Savings",
        AccountType.CD => $"{termMonths}-Month CD",
        _ => throw new ArgumentOutOfRangeException(nameof(type), type, "Unknown account type."),
    };

    /// <summary>Accounts a deposit can be transferred from: open, liquid (non-CD) accounts.</summary>
    public static bool CanFundTransfers(Account account) =>
        account.Status == AccountStatus.Active && account.Type != AccountType.CD;

    public static string FormatCurrency(decimal amount) => amount.ToString("C2", UsCulture);
}
