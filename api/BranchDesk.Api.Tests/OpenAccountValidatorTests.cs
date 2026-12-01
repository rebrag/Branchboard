using BranchDesk.Api.Contracts;
using BranchDesk.Api.Domain;
using BranchDesk.Api.Services;
using BranchDesk.Api.Validation;

namespace BranchDesk.Api.Tests;

/// <summary>Unit tests for the account-opening rules, with no HTTP or database involved.</summary>
public sealed class OpenAccountValidatorTests
{
    private static readonly Account Checking = new()
    {
        Id = 10,
        CustomerId = 1,
        Type = AccountType.Checking,
        Nickname = "Everyday Checking",
        MaskedNumber = "****1111",
        Balance = 1_000m,
        Status = AccountStatus.Active,
        Ownership = AccountOwnership.Individual,
    };

    private static readonly Account DormantSavings = new()
    {
        Id = 11,
        CustomerId = 1,
        Type = AccountType.Savings,
        Nickname = "Old Savings",
        MaskedNumber = "****2222",
        Balance = 5_000m,
        Status = AccountStatus.Dormant,
        Ownership = AccountOwnership.Individual,
    };

    private static readonly Account[] Accounts = [Checking, DormantSavings];

    private static OpenAccountValidationResult Validate(OpenAccountRequest request) =>
        OpenAccountValidator.Validate(request, Accounts);

    [Fact]
    public void Valid_request_produces_a_typed_application()
    {
        var result = Validate(TestRequests.ValidOpenAccount());

        Assert.True(result.IsValid);
        Assert.True(result.Errors.IsEmpty);
        var application = Assert.IsType<AccountApplication>(result.Application);
        Assert.Equal(AccountType.Savings, application.Type);
        Assert.Equal(IdType.DriversLicense, application.IdType);
        Assert.Equal(AccountOwnership.Individual, application.Ownership);
        Assert.Equal(FundingSource.Cash, application.FundingSource);
        Assert.Equal(500m, application.OpeningDeposit);
        Assert.Null(application.FundingAccount);
    }

    [Theory]
    [InlineData(AccountType.Checking, 25)]
    [InlineData(AccountType.Savings, 50)]
    [InlineData(AccountType.CD, 500)]
    public void Minimum_opening_deposits_match_the_product_sheet(AccountType type, int expected)
    {
        Assert.Equal(expected, ProductRules.MinimumOpeningDeposit(type));
    }

    [Theory]
    [InlineData(6)]
    [InlineData(12)]
    [InlineData(24)]
    public void Supported_cd_terms_are_accepted(int term)
    {
        var result = Validate(TestRequests.ValidOpenAccount() with { ProductType = "CD", TermMonths = term });

        Assert.True(result.IsValid);
        Assert.Equal(term, result.Application!.TermMonths);
    }

    [Fact]
    public void Term_on_a_non_cd_product_is_rejected()
    {
        var result = Validate(TestRequests.ValidOpenAccount() with { ProductType = "Checking", TermMonths = 12 });

        Assert.False(result.IsValid);
        Assert.True(result.Errors.Has("termMonths"));
    }

    [Theory]
    [InlineData("savings")]
    [InlineData("1")]
    [InlineData("")]
    [InlineData(null)]
    public void Product_must_be_an_exact_documented_name(string? productType)
    {
        var result = Validate(TestRequests.ValidOpenAccount() with { ProductType = productType });

        Assert.True(result.Errors.Has("productType"));
    }

    [Theory]
    [InlineData("123")]
    [InlineData("12345")]
    [InlineData("12-4")]
    [InlineData("    ")]
    [InlineData(null)]
    public void Id_last4_must_be_exactly_four_letters_or_digits(string? last4)
    {
        var request = TestRequests.ValidOpenAccount();

        var result = Validate(request with { Identity = request.Identity! with { IdLast4 = last4 } });

        Assert.True(result.Errors.Has("identity.idLast4"));
    }

    [Fact]
    public void Id_last4_may_contain_letters()
    {
        var request = TestRequests.ValidOpenAccount();

        var result = Validate(request with { Identity = request.Identity! with { IdLast4 = "A1b2" } });

        Assert.True(result.IsValid);
    }

    [Fact]
    public void Joint_fields_are_ignored_for_individual_ownership()
    {
        var result = Validate(TestRequests.ValidOpenAccount() with
        {
            Ownership = "Individual",
            JointOwnerName = "Someone Else",
            JointOwnerRelationship = "Spouse",
        });

        Assert.True(result.IsValid);
        Assert.Null(result.Application!.JointOwnerName);
        Assert.Null(result.Application.JointOwnerRelationship);
    }

    [Fact]
    public void Deposit_with_fractions_of_a_cent_is_rejected()
    {
        var result = Validate(TestRequests.ValidOpenAccount() with { OpeningDeposit = 100.005m });

        Assert.True(result.Errors.Has("openingDeposit"));
    }

    [Fact]
    public void Deposit_above_the_branch_limit_is_rejected()
    {
        var result = Validate(TestRequests.ValidOpenAccount() with
        {
            OpeningDeposit = ProductRules.MaximumOpeningDeposit + 0.01m,
        });

        Assert.True(result.Errors.Has("openingDeposit"));
    }

    [Fact]
    public void Transfer_from_an_active_account_with_enough_funds_is_accepted()
    {
        var result = Validate(TestRequests.ValidOpenAccount() with
        {
            OpeningDeposit = 1_000m,
            FundingSource = "Transfer",
            FundingAccountId = Checking.Id,
        });

        Assert.True(result.IsValid);
        Assert.Same(Checking, result.Application!.FundingAccount);
    }

    [Fact]
    public void Transfer_from_a_dormant_account_is_rejected()
    {
        var result = Validate(TestRequests.ValidOpenAccount() with
        {
            FundingSource = "Transfer",
            FundingAccountId = DormantSavings.Id,
        });

        Assert.True(result.Errors.Has("fundingAccountId"));
    }

    [Fact]
    public void Funding_account_is_ignored_for_cash_deposits()
    {
        var result = Validate(TestRequests.ValidOpenAccount() with { FundingSource = "Cash", FundingAccountId = 999 });

        Assert.True(result.IsValid);
        Assert.Null(result.Application!.FundingAccount);
    }

    [Fact]
    public void Multiple_problems_are_all_reported_at_once()
    {
        var result = Validate(new OpenAccountRequest(
            ProductType: null,
            TermMonths: null,
            Nickname: new string('x', ProductRules.MaximumNicknameLength + 1),
            Identity: null,
            Ownership: null,
            JointOwnerName: null,
            JointOwnerRelationship: null,
            Disclosures: null,
            OpeningDeposit: null,
            FundingSource: null,
            FundingAccountId: null));

        var errors = result.Errors.ToDictionary();
        Assert.False(result.IsValid);
        Assert.Equal(
            ["disclosures", "fundingSource", "identity", "nickname", "openingDeposit", "ownership", "productType"],
            errors.Keys.Order(StringComparer.Ordinal));
    }

    [Fact]
    public void Opening_summary_starts_with_the_standard_phrase()
    {
        var application = Validate(TestRequests.ValidOpenAccount()).Application!;

        var summary = AccountOpeningService.DescribeOpening(application);

        Assert.Equal("Opened new Savings account via Branch Desk. Opening deposit $500.00 (cash).", summary);
    }
}
