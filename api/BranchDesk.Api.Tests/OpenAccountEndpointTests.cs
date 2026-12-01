using System.Net;
using System.Net.Http.Json;
using System.Text;
using BranchDesk.Api.Contracts;
using BranchDesk.Api.Domain;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;

namespace BranchDesk.Api.Tests;

/// <summary>End-to-end tests for <c>POST /api/customers/{id}/accounts</c> through the real pipeline.</summary>
public sealed class OpenAccountEndpointTests(BranchDeskApiFactory factory) : IClassFixture<BranchDeskApiFactory>
{
    private const int CustomerId = 1;
    private const int OtherCustomerId = 2;

    private readonly HttpClient _client = factory.CreateClient();

    private Task<HttpResponseMessage> PostAsync(OpenAccountRequest request, int customerId = CustomerId) =>
        _client.PostAsJsonAsync($"/api/customers/{customerId}/accounts", request, BranchDeskApiFactory.Json);

    private static async Task<IDictionary<string, string[]>> ReadValidationErrorsAsync(HttpResponseMessage response)
    {
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);

        var problem = await response.ReadRequiredAsync<HttpValidationProblemDetails>();
        Assert.Equal(StatusCodes.Status400BadRequest, problem.Status);
        return problem.Errors;
    }

    /// <summary>
    /// The customer's best-funded checking account. Tests in this class share one database and
    /// some of them open small new checking accounts, so "the first checking account" is not stable.
    /// </summary>
    private static AccountDto FundedChecking(CustomerDetailDto customer) => customer.Accounts
        .Where(a => a.Type == AccountType.Checking && a.Status == AccountStatus.Active)
        .MaxBy(a => a.Balance)!;

    [Fact]
    public async Task Valid_submission_creates_the_account_and_a_timeline_entry()
    {
        var response = await PostAsync(TestRequests.ValidOpenAccount());

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var result = await response.ReadRequiredAsync<OpenAccountResponse>();

        Assert.True(result.Account.Id > 0);
        Assert.Equal(CustomerId, result.Account.CustomerId);
        Assert.Equal(AccountType.Savings, result.Account.Type);
        Assert.Equal("Emergency Fund", result.Account.Nickname);
        Assert.Equal(500m, result.Account.Balance);
        Assert.Equal(AccountStatus.Active, result.Account.Status);
        Assert.Equal(AccountOwnership.Individual, result.Account.Ownership);
        Assert.Null(result.Account.TermMonths);
        Assert.Matches(@"^\*{4}\d{4}$", result.Account.MaskedNumber);
        Assert.Null(result.FundingAccount);

        Assert.Equal(InteractionType.BranchVisit, result.Interaction.Type);
        Assert.StartsWith("Opened new Savings account via Branch Desk", result.Interaction.Summary);
        Assert.Contains("$500.00", result.Interaction.Summary);
        Assert.Equal("Jordan Lee", result.Interaction.CreatedBy);
    }

    [Fact]
    public async Task New_account_and_interaction_appear_on_the_customer_profile()
    {
        var response = await PostAsync(TestRequests.ValidOpenAccount() with { Nickname = "Profile Check" });
        var result = await response.ReadRequiredAsync<OpenAccountResponse>();

        var customer = await _client.GetCustomerAsync(CustomerId);

        Assert.Contains(customer.Accounts, a => a.Id == result.Account.Id && a.Nickname == "Profile Check");
        Assert.Equal(result.Interaction.Id, customer.Interactions[0].Id);
    }

    [Fact]
    public async Task Nickname_defaults_from_the_product_when_omitted()
    {
        var response = await PostAsync(TestRequests.ValidOpenAccount() with { Nickname = "  " });
        var result = await response.ReadRequiredAsync<OpenAccountResponse>();

        Assert.Equal("Statement Savings", result.Account.Nickname);
    }

    [Fact]
    public async Task Cd_with_a_term_is_opened_with_that_term()
    {
        var request = TestRequests.ValidOpenAccount() with
        {
            ProductType = "CD",
            TermMonths = 12,
            Nickname = null,
            OpeningDeposit = 500m,
        };

        var response = await PostAsync(request);

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var result = await response.ReadRequiredAsync<OpenAccountResponse>();
        Assert.Equal(AccountType.CD, result.Account.Type);
        Assert.Equal(12, result.Account.TermMonths);
        Assert.Equal("12-Month CD", result.Account.Nickname);
        Assert.EndsWith("Term: 12 months.", result.Interaction.Summary);
    }

    [Fact]
    public async Task Joint_account_records_the_joint_owner()
    {
        var request = TestRequests.ValidOpenAccount() with
        {
            Ownership = "Joint",
            JointOwnerName = "  Sam Thompson ",
            JointOwnerRelationship = "Spouse",
        };

        var response = await PostAsync(request);

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var result = await response.ReadRequiredAsync<OpenAccountResponse>();
        Assert.Equal(AccountOwnership.Joint, result.Account.Ownership);
        Assert.Equal("Sam Thompson", result.Account.JointOwnerName);
    }

    [Fact]
    public async Task Transfer_funding_debits_the_source_account()
    {
        var before = await _client.GetCustomerAsync(CustomerId);
        var source = FundedChecking(before);

        var request = TestRequests.ValidOpenAccount() with
        {
            OpeningDeposit = 250.50m,
            FundingSource = "Transfer",
            FundingAccountId = source.Id,
        };

        var response = await PostAsync(request);

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var result = await response.ReadRequiredAsync<OpenAccountResponse>();
        Assert.NotNull(result.FundingAccount);
        Assert.Equal(source.Id, result.FundingAccount.Id);
        Assert.Equal(source.Balance - 250.50m, result.FundingAccount.Balance);
        Assert.Contains($"transfer from {source.Nickname}", result.Interaction.Summary);

        var after = await _client.GetCustomerAsync(CustomerId);
        Assert.Equal(source.Balance - 250.50m, after.Accounts.Single(a => a.Id == source.Id).Balance);
    }

    [Theory]
    [InlineData("Checking", 24.99)]
    [InlineData("Savings", 49.99)]
    [InlineData("CD", 499.99)]
    public async Task Deposit_below_the_product_minimum_is_rejected(string productType, double deposit)
    {
        var request = TestRequests.ValidOpenAccount() with
        {
            ProductType = productType,
            TermMonths = productType == "CD" ? 6 : null,
            OpeningDeposit = (decimal)deposit,
        };

        var errors = await ReadValidationErrorsAsync(await PostAsync(request));

        Assert.Contains("Minimum opening deposit", Assert.Single(errors["openingDeposit"]));
    }

    [Theory]
    [InlineData("Checking", 25)]
    [InlineData("Savings", 50)]
    [InlineData("CD", 500)]
    public async Task Deposit_at_exactly_the_product_minimum_is_accepted(string productType, int deposit)
    {
        var request = TestRequests.ValidOpenAccount() with
        {
            ProductType = productType,
            TermMonths = productType == "CD" ? 24 : null,
            OpeningDeposit = deposit,
        };

        var response = await PostAsync(request);

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
    }

    [Fact]
    public async Task Cd_without_a_term_is_rejected()
    {
        var request = TestRequests.ValidOpenAccount() with { ProductType = "CD", TermMonths = null, OpeningDeposit = 1000m };

        var errors = await ReadValidationErrorsAsync(await PostAsync(request));

        Assert.True(errors.ContainsKey("termMonths"));
    }

    [Fact]
    public async Task Cd_with_an_unsupported_term_is_rejected()
    {
        var request = TestRequests.ValidOpenAccount() with { ProductType = "CD", TermMonths = 18, OpeningDeposit = 1000m };

        var errors = await ReadValidationErrorsAsync(await PostAsync(request));

        Assert.True(errors.ContainsKey("termMonths"));
    }

    [Fact]
    public async Task Unknown_product_is_rejected_with_a_field_error()
    {
        var request = TestRequests.ValidOpenAccount() with { ProductType = "MoneyMarket" };

        var errors = await ReadValidationErrorsAsync(await PostAsync(request));

        Assert.Contains("Checking, Savings, CD", Assert.Single(errors["productType"]));
    }

    [Fact]
    public async Task Incomplete_identity_check_is_rejected()
    {
        var request = TestRequests.ValidOpenAccount() with
        {
            Identity = new IdentityCheckRequest(
                GovernmentIdVerified: true,
                AddressVerified: false,
                OfacCheckPassed: false,
                IdType: "LibraryCard",
                IdLast4: "12"),
        };

        var errors = await ReadValidationErrorsAsync(await PostAsync(request));

        Assert.False(errors.ContainsKey("identity.governmentIdVerified"));
        Assert.True(errors.ContainsKey("identity.addressVerified"));
        Assert.True(errors.ContainsKey("identity.ofacCheckPassed"));
        Assert.True(errors.ContainsKey("identity.idType"));
        Assert.True(errors.ContainsKey("identity.idLast4"));
    }

    [Fact]
    public async Task Joint_ownership_requires_the_second_owner_and_relationship()
    {
        var request = TestRequests.ValidOpenAccount() with
        {
            Ownership = "Joint",
            JointOwnerName = " ",
            JointOwnerRelationship = null,
        };

        var errors = await ReadValidationErrorsAsync(await PostAsync(request));

        Assert.True(errors.ContainsKey("jointOwnerName"));
        Assert.True(errors.ContainsKey("jointOwnerRelationship"));
    }

    [Fact]
    public async Task Every_disclosure_must_be_acknowledged()
    {
        var request = TestRequests.ValidOpenAccount() with
        {
            Disclosures = new DisclosureAcknowledgmentsRequest(
                AccountAgreement: true,
                FeeSchedule: false,
                PrivacyNotice: false),
        };

        var errors = await ReadValidationErrorsAsync(await PostAsync(request));

        Assert.False(errors.ContainsKey("disclosures.accountAgreement"));
        Assert.True(errors.ContainsKey("disclosures.feeSchedule"));
        Assert.True(errors.ContainsKey("disclosures.privacyNotice"));
    }

    [Fact]
    public async Task Transfer_without_a_funding_account_is_rejected()
    {
        var request = TestRequests.ValidOpenAccount() with { FundingSource = "Transfer", FundingAccountId = null };

        var errors = await ReadValidationErrorsAsync(await PostAsync(request));

        Assert.True(errors.ContainsKey("fundingAccountId"));
    }

    [Fact]
    public async Task Transfer_larger_than_the_source_balance_is_rejected()
    {
        var customer = await _client.GetCustomerAsync(CustomerId);
        var source = FundedChecking(customer);

        var request = TestRequests.ValidOpenAccount() with
        {
            OpeningDeposit = source.Balance + 1m,
            FundingSource = "Transfer",
            FundingAccountId = source.Id,
        };

        var errors = await ReadValidationErrorsAsync(await PostAsync(request));

        Assert.Contains("does not cover the opening deposit", Assert.Single(errors["fundingAccountId"]));
    }

    [Fact]
    public async Task Transfer_from_another_customers_account_is_rejected()
    {
        var other = await _client.GetCustomerAsync(OtherCustomerId);
        var foreignAccount = other.Accounts.First(a => a.Type == AccountType.Checking);

        var request = TestRequests.ValidOpenAccount() with
        {
            FundingSource = "Transfer",
            FundingAccountId = foreignAccount.Id,
        };

        var errors = await ReadValidationErrorsAsync(await PostAsync(request));

        Assert.Contains("not found for this customer", Assert.Single(errors["fundingAccountId"]));
        var otherAfter = await _client.GetCustomerAsync(OtherCustomerId);
        Assert.Equal(foreignAccount.Balance, otherAfter.Accounts.Single(a => a.Id == foreignAccount.Id).Balance);
    }

    [Fact]
    public async Task Transfer_from_a_cd_is_rejected()
    {
        var customer = await _client.GetCustomerAsync(OtherCustomerId);
        var cd = customer.Accounts.First(a => a.Type == AccountType.CD);

        var request = TestRequests.ValidOpenAccount() with
        {
            FundingSource = "Transfer",
            FundingAccountId = cd.Id,
        };

        var errors = await ReadValidationErrorsAsync(await PostAsync(request, OtherCustomerId));

        Assert.Contains("active checking or savings", Assert.Single(errors["fundingAccountId"]));
    }

    [Fact]
    public async Task Rejected_submission_changes_nothing()
    {
        const int untouchedCustomerId = 3;
        var before = await _client.GetCustomerAsync(untouchedCustomerId);

        var response = await PostAsync(TestRequests.ValidOpenAccount() with { OpeningDeposit = 1m }, untouchedCustomerId);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var after = await _client.GetCustomerAsync(untouchedCustomerId);
        Assert.Equal(before.Accounts.Count, after.Accounts.Count);
        Assert.Equal(before.Interactions.Count, after.Interactions.Count);
    }

    [Fact]
    public async Task Empty_body_reports_every_missing_section()
    {
        var response = await _client.PostAsJsonAsync($"/api/customers/{CustomerId}/accounts", new { });

        var errors = await ReadValidationErrorsAsync(response);

        Assert.Superset(
            new HashSet<string> { "productType", "identity", "ownership", "disclosures", "openingDeposit", "fundingSource" },
            errors.Keys.ToHashSet());
    }

    [Fact]
    public async Task Unknown_customer_returns_404_problem_details()
    {
        var response = await PostAsync(TestRequests.ValidOpenAccount(), customerId: 9999);

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
        var problem = await response.ReadRequiredAsync<ProblemDetails>();
        Assert.Equal("Customer not found", problem.Title);
    }

    [Fact]
    public async Task Malformed_json_returns_400_problem_details()
    {
        using var content = new StringContent("{ \"productType\": \"Savings\", ", Encoding.UTF8, "application/json");

        var response = await _client.PostAsync($"/api/customers/{CustomerId}/accounts", content);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
        var problem = await response.ReadRequiredAsync<ProblemDetails>();
        Assert.Equal("The request could not be read", problem.Title);
    }

    [Fact]
    public async Task Wrong_json_type_returns_400_problem_details()
    {
        using var content = new StringContent(
            "{ \"openingDeposit\": \"five hundred\" }",
            Encoding.UTF8,
            "application/json");

        var response = await _client.PostAsync($"/api/customers/{CustomerId}/accounts", content);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
    }
}
