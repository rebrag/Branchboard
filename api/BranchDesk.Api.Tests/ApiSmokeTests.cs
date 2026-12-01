using System.Net;
using System.Net.Http.Json;
using BranchDesk.Api.Contracts;
using BranchDesk.Api.Domain;
using Microsoft.AspNetCore.Http;

namespace BranchDesk.Api.Tests;

/// <summary>Coverage for the rest of the API surface: seeding, search, CRM writes, dashboard, reset, CORS.</summary>
public sealed class ApiSmokeTests(BranchDeskApiFactory factory) : IClassFixture<BranchDeskApiFactory>
{
    private readonly HttpClient _client = factory.CreateClient();

    [Fact]
    public async Task Database_is_seeded_with_25_customers_on_startup()
    {
        var page = await _client.GetRequiredAsync<PagedResult<CustomerSummaryDto>>("/api/customers?pageSize=50");

        Assert.Equal(25, page.TotalCount);
        Assert.Equal(25, page.Items.Count);
        Assert.Equal(1, page.TotalPages);
    }

    [Fact]
    public async Task Seeded_customers_only_expose_a_masked_ssn()
    {
        for (var id = 1; id <= 25; id++)
        {
            var customer = await _client.GetCustomerAsync(id);
            Assert.Matches(@"^\*{3}-\*{2}-\d{4}$", customer.MaskedSsn);
        }
    }

    [Theory]
    [InlineData("thompson", "Thompson")]
    [InlineData("AVA THO", "Thompson")]
    [InlineData("marcus.rivera@example.com", "Rivera")]
    [InlineData("555-0103", "Whitfield")]
    [InlineData("2075550103", "Whitfield")]
    public async Task Search_matches_name_email_and_phone(string search, string expectedLastName)
    {
        var page = await _client.GetRequiredAsync<PagedResult<CustomerSummaryDto>>(
            $"/api/customers?search={Uri.EscapeDataString(search)}");

        Assert.Contains(page.Items, c => c.LastName == expectedLastName);
    }

    [Fact]
    public async Task Search_treats_like_wildcards_as_plain_text()
    {
        var page = await _client.GetRequiredAsync<PagedResult<CustomerSummaryDto>>("/api/customers?search=%25");

        Assert.Equal(0, page.TotalCount);
    }

    [Fact]
    public async Task Search_is_paginated()
    {
        var first = await _client.GetRequiredAsync<PagedResult<CustomerSummaryDto>>("/api/customers?page=1&pageSize=10");
        var third = await _client.GetRequiredAsync<PagedResult<CustomerSummaryDto>>("/api/customers?page=3&pageSize=10");

        Assert.Equal(10, first.Items.Count);
        Assert.Equal(5, third.Items.Count);
        Assert.Equal(3, first.TotalPages);
        Assert.Empty(first.Items.Select(c => c.Id).Intersect(third.Items.Select(c => c.Id)));
    }

    [Theory]
    [InlineData("/api/customers?page=0")]
    [InlineData("/api/customers?pageSize=500")]
    [InlineData("/api/customers?page=abc")]
    public async Task Invalid_paging_returns_400(string url)
    {
        var response = await _client.GetAsync(url);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
    }

    [Fact]
    public async Task Customer_profile_lists_interactions_newest_first()
    {
        var customer = await _client.GetCustomerAsync(1);

        Assert.NotEmpty(customer.Accounts);
        Assert.NotEmpty(customer.Interactions);
        Assert.Equal(
            customer.Interactions.OrderByDescending(i => i.CreatedAt).Select(i => i.Id),
            customer.Interactions.Select(i => i.Id));
    }

    [Fact]
    public async Task Unknown_customer_returns_404()
    {
        var response = await _client.GetAsync("/api/customers/9999");

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }

    [Fact]
    public async Task Logging_an_interaction_puts_it_at_the_top_of_the_timeline()
    {
        var response = await _client.PostAsJsonAsync(
            "/api/customers/4/interactions",
            new LogInteractionRequest("PhoneCall", "  Confirmed Thursday appointment.  "));

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var created = await response.ReadRequiredAsync<InteractionDto>();
        Assert.Equal(InteractionType.PhoneCall, created.Type);
        Assert.Equal("Confirmed Thursday appointment.", created.Summary);
        Assert.Equal("Jordan Lee", created.CreatedBy);

        var customer = await _client.GetCustomerAsync(4);
        Assert.Equal(created.Id, customer.Interactions[0].Id);
    }

    [Fact]
    public async Task Interaction_with_bad_input_returns_field_errors()
    {
        var response = await _client.PostAsJsonAsync(
            "/api/customers/4/interactions",
            new LogInteractionRequest("Telegram", "x"));

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var problem = await response.ReadRequiredAsync<HttpValidationProblemDetails>();
        Assert.True(problem.Errors.ContainsKey("type"));
        Assert.True(problem.Errors.ContainsKey("summary"));
    }

    [Fact]
    public async Task Follow_up_task_can_be_created_and_marked_done()
    {
        var dashboard = await _client.GetRequiredAsync<DashboardDto>("/api/dashboard");
        var dueDate = dashboard.BusinessDate.AddDays(3);

        var createResponse = await _client.PostAsJsonAsync(
            "/api/customers/9/tasks",
            new CreateFollowUpTaskRequest("Send welcome packet", dueDate.ToString("yyyy-MM-dd")));

        Assert.Equal(HttpStatusCode.Created, createResponse.StatusCode);
        var task = await createResponse.ReadRequiredAsync<FollowUpTaskDto>();
        Assert.Equal(FollowUpStatus.Open, task.Status);
        Assert.Equal(dueDate, task.DueDate);

        var patchResponse = await _client.PatchAsJsonAsync(
            $"/api/tasks/{task.Id}",
            new UpdateFollowUpTaskRequest("Done"));

        Assert.Equal(HttpStatusCode.OK, patchResponse.StatusCode);
        var updated = await patchResponse.ReadRequiredAsync<FollowUpTaskDto>();
        Assert.Equal(FollowUpStatus.Done, updated.Status);
    }

    [Theory]
    [InlineData("Call back", "not-a-date")]
    [InlineData("Call back", "2001-01-01")]
    [InlineData("", "2099-01-01")]
    public async Task Follow_up_task_with_bad_input_returns_400(string title, string dueDate)
    {
        var response = await _client.PostAsJsonAsync(
            "/api/customers/9/tasks",
            new CreateFollowUpTaskRequest(title, dueDate));

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task Patching_an_unknown_task_returns_404()
    {
        var response = await _client.PatchAsJsonAsync("/api/tasks/99999", new UpdateFollowUpTaskRequest("Done"));

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }

    [Fact]
    public async Task Dashboard_has_work_due_today_overdue_work_and_recent_accounts()
    {
        var dashboard = await _client.GetRequiredAsync<DashboardDto>("/api/dashboard");

        Assert.Equal(25, dashboard.Counts.Customers);
        Assert.NotEmpty(dashboard.TasksDueToday);
        Assert.NotEmpty(dashboard.OverdueTasks);
        Assert.NotEmpty(dashboard.RecentAccounts);
        Assert.All(dashboard.TasksDueToday, t => Assert.Equal(dashboard.BusinessDate, t.DueDate));
        Assert.All(dashboard.OverdueTasks, t => Assert.True(t.DueDate < dashboard.BusinessDate));
        Assert.All(dashboard.TasksDueToday.Concat(dashboard.OverdueTasks), t => Assert.Equal(FollowUpStatus.Open, t.Status));
        Assert.All(dashboard.RecentAccounts, a => Assert.False(string.IsNullOrWhiteSpace(a.CustomerName)));
        Assert.True(dashboard.Counts.TotalDeposits > 0);
    }

    [Fact]
    public async Task Preflight_from_the_configured_origin_is_allowed()
    {
        using var request = new HttpRequestMessage(HttpMethod.Options, "/api/customers/1/accounts");
        request.Headers.Add("Origin", BranchDeskApiFactory.AllowedOrigin);
        request.Headers.Add("Access-Control-Request-Method", "POST");
        request.Headers.Add("Access-Control-Request-Headers", "content-type");

        var response = await _client.SendAsync(request);

        Assert.True(response.IsSuccessStatusCode);
        Assert.Equal(
            BranchDeskApiFactory.AllowedOrigin,
            Assert.Single(response.Headers.GetValues("Access-Control-Allow-Origin")));
    }

    [Fact]
    public async Task Requests_from_other_origins_get_no_cors_headers()
    {
        using var request = new HttpRequestMessage(HttpMethod.Get, "/api/dashboard");
        request.Headers.Add("Origin", "https://not-allowed.example.test");

        var response = await _client.SendAsync(request);

        Assert.False(response.Headers.Contains("Access-Control-Allow-Origin"));
    }

    [Fact]
    public async Task OpenApi_document_describes_the_account_opening_endpoint()
    {
        var document = await _client.GetStringAsync("/openapi/v1.json");

        Assert.Contains("/api/customers/{id}/accounts", document);
        Assert.Contains("Branch Desk API", document);
    }
}

/// <summary>Reset gets its own factory so wiping the database cannot disturb other tests.</summary>
public sealed class DemoResetTests(BranchDeskApiFactory factory) : IClassFixture<BranchDeskApiFactory>
{
    private readonly HttpClient _client = factory.CreateClient();

    [Fact]
    public async Task Reset_discards_changes_and_restores_the_seed_data()
    {
        var original = await _client.GetCustomerAsync(1);

        var opened = await _client.PostAsJsonAsync("/api/customers/1/accounts", TestRequests.ValidOpenAccount());
        Assert.Equal(HttpStatusCode.Created, opened.StatusCode);
        Assert.Equal(original.Accounts.Count + 1, (await _client.GetCustomerAsync(1)).Accounts.Count);

        var response = await _client.PostAsync("/api/demo/reset", content: null);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var summary = await response.ReadRequiredAsync<DemoResetResponse>();
        Assert.Equal(25, summary.Customers);

        var restored = await _client.GetCustomerAsync(1);
        Assert.Equal(original.Accounts.Select(a => a.Id), restored.Accounts.Select(a => a.Id));
        Assert.Equal(original.Interactions.Select(i => i.Id), restored.Interactions.Select(i => i.Id));
        Assert.Equal(original.FirstName, restored.FirstName);
    }

    [Fact]
    public async Task Reset_is_rate_limited()
    {
        var statuses = new List<HttpStatusCode>();
        for (var attempt = 0; attempt < 8; attempt++)
        {
            statuses.Add((await _client.PostAsync("/api/demo/reset", content: null)).StatusCode);
        }

        Assert.Contains(HttpStatusCode.OK, statuses);
        Assert.Contains(HttpStatusCode.TooManyRequests, statuses);
    }
}
