using BranchDesk.Api.Contracts;
using BranchDesk.Api.Data;
using BranchDesk.Api.Domain;
using BranchDesk.Api.Infrastructure;
using BranchDesk.Api.Services;
using BranchDesk.Api.Validation;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace BranchDesk.Api.Endpoints;

internal static class CustomerEndpoints
{
    public const int DefaultPageSize = 10;
    public const int MaximumPageSize = 50;
    public const int MaximumSearchLength = 100;

    public static RouteGroupBuilder MapCustomerEndpoints(this RouteGroupBuilder api)
    {
        var group = api.MapGroup("/customers").WithTags("Customers");

        group.MapGet("", SearchCustomers)
            .WithName("SearchCustomers")
            .WithSummary("Search customers by name, email or phone (paginated).")
            .ProducesValidationProblem();

        group.MapGet("/{id:int}", GetCustomer)
            .WithName("GetCustomer")
            .WithSummary("Customer profile with accounts, interactions (newest first) and follow-up tasks.")
            .ProducesProblem(StatusCodes.Status404NotFound);

        group.MapPost("/{id:int}/interactions", LogInteraction)
            .WithName("LogInteraction")
            .WithSummary("Log an interaction on the customer's timeline.")
            .ProducesProblem(StatusCodes.Status404NotFound);

        group.MapPost("/{id:int}/tasks", CreateFollowUpTask)
            .WithName("CreateFollowUpTask")
            .WithSummary("Add a follow-up task for the customer.")
            .ProducesProblem(StatusCodes.Status404NotFound);

        group.MapPost("/{id:int}/accounts", OpenAccount)
            .WithName("OpenAccount")
            .WithSummary("Submit an in-branch account opening. Creates the account and a timeline entry.")
            .ProducesProblem(StatusCodes.Status404NotFound);

        return api;
    }

    private static async Task<Results<Ok<PagedResult<CustomerSummaryDto>>, ValidationProblem>> SearchCustomers(
        string? search,
        int? page,
        int? pageSize,
        BranchDeskDbContext db,
        CancellationToken cancellationToken)
    {
        var errors = new ValidationErrors();
        var pageNumber = page ?? 1;
        var size = pageSize ?? DefaultPageSize;
        var term = search?.Trim() ?? string.Empty;

        if (pageNumber < 1)
        {
            errors.Add("page", "Page must be 1 or greater.");
        }

        if (size is < 1 or > MaximumPageSize)
        {
            errors.Add("pageSize", $"Page size must be between 1 and {MaximumPageSize}.");
        }

        if (term.Length > MaximumSearchLength)
        {
            errors.Add("search", $"Search must be {MaximumSearchLength} characters or fewer.");
        }

        if (!errors.IsEmpty)
        {
            return TypedResults.ValidationProblem(errors.ToDictionary());
        }

        var query = db.Customers.AsNoTracking();

        if (term.Length > 0)
        {
            var pattern = $"%{EscapeLike(term)}%";

            // "5550142" should find "(207) 555-0142": when the term looks like a phone number,
            // also compare digits only. SQLite's LIKE is case-insensitive for ASCII.
            var digits = new string(term.Where(char.IsAsciiDigit).ToArray());
            var looksLikePhone = digits.Length >= 3 && term.All(c => char.IsAsciiDigit(c) || " ()-+.".Contains(c));
            var phonePattern = looksLikePhone ? $"%{digits}%" : null;

            query = query.Where(c =>
                EF.Functions.Like(c.FirstName + " " + c.LastName, pattern, "\\") ||
                EF.Functions.Like(c.LastName + ", " + c.FirstName, pattern, "\\") ||
                EF.Functions.Like(c.Email, pattern, "\\") ||
                EF.Functions.Like(c.Phone, pattern, "\\") ||
                (phonePattern != null && EF.Functions.Like(
                    c.Phone.Replace("(", "").Replace(")", "").Replace("-", "").Replace(" ", ""),
                    phonePattern)));
        }

        var totalCount = await query.CountAsync(cancellationToken);

        var items = await query
            .OrderBy(c => c.LastName)
            .ThenBy(c => c.FirstName)
            .ThenBy(c => c.Id)
            .Skip((pageNumber - 1) * size)
            .Take(size)
            .Select(c => new CustomerSummaryDto(
                c.Id,
                c.FirstName,
                c.LastName,
                c.Email,
                c.Phone,
                c.Segment,
                c.CustomerSince,
                c.Accounts.Count(a => a.Status != AccountStatus.Closed),
                c.Tasks.Count(t => t.Status == FollowUpStatus.Open)))
            .ToListAsync(cancellationToken);

        var totalPages = (int)Math.Ceiling(totalCount / (double)size);

        return TypedResults.Ok(new PagedResult<CustomerSummaryDto>(items, pageNumber, size, totalCount, totalPages));
    }

    private static async Task<Results<Ok<CustomerDetailDto>, ProblemHttpResult>> GetCustomer(
        int id,
        BranchDeskDbContext db,
        CancellationToken cancellationToken)
    {
        var customer = await db.Customers
            .AsNoTracking()
            .AsSplitQuery()
            .Include(c => c.Accounts)
            .Include(c => c.Interactions)
            .Include(c => c.Tasks)
            .FirstOrDefaultAsync(c => c.Id == id, cancellationToken);

        return customer is null
            ? ApiProblems.CustomerNotFound(id)
            : TypedResults.Ok(customer.ToDetailDto());
    }

    private static async Task<Results<Created<InteractionDto>, ValidationProblem, ProblemHttpResult>> LogInteraction(
        int id,
        LogInteractionRequest request,
        BranchDeskDbContext db,
        BranchClock clock,
        IOptions<BranchOptions> branchOptions,
        CancellationToken cancellationToken)
    {
        var errors = RequestValidators.Validate(request, out var type, out var summary);
        if (!errors.IsEmpty)
        {
            return TypedResults.ValidationProblem(errors.ToDictionary());
        }

        if (!await db.Customers.AnyAsync(c => c.Id == id, cancellationToken))
        {
            return ApiProblems.CustomerNotFound(id);
        }

        var interaction = new Interaction
        {
            CustomerId = id,
            Type = type,
            Summary = summary,
            CreatedBy = branchOptions.Value.BankerName,
            CreatedAt = clock.UtcNow,
        };

        db.Interactions.Add(interaction);
        await db.SaveChangesAsync(cancellationToken);

        return TypedResults.Created($"/api/customers/{id}", interaction.ToDto());
    }

    private static async Task<Results<Created<FollowUpTaskDto>, ValidationProblem, ProblemHttpResult>> CreateFollowUpTask(
        int id,
        CreateFollowUpTaskRequest request,
        BranchDeskDbContext db,
        BranchClock clock,
        CancellationToken cancellationToken)
    {
        var errors = RequestValidators.Validate(request, clock.Today, out var title, out var dueDate);
        if (!errors.IsEmpty)
        {
            return TypedResults.ValidationProblem(errors.ToDictionary());
        }

        if (!await db.Customers.AnyAsync(c => c.Id == id, cancellationToken))
        {
            return ApiProblems.CustomerNotFound(id);
        }

        var task = new FollowUpTask
        {
            CustomerId = id,
            Title = title,
            DueDate = dueDate,
            Status = FollowUpStatus.Open,
            CreatedAt = clock.UtcNow,
        };

        db.FollowUpTasks.Add(task);
        await db.SaveChangesAsync(cancellationToken);

        return TypedResults.Created($"/api/customers/{id}", task.ToDto());
    }

    private static async Task<Results<Created<OpenAccountResponse>, ValidationProblem, ProblemHttpResult>> OpenAccount(
        int id,
        OpenAccountRequest request,
        AccountOpeningService accountOpening,
        CancellationToken cancellationToken)
    {
        var outcome = await accountOpening.OpenAsync(id, request, cancellationToken);

        return outcome switch
        {
            OpenAccountOutcome.Opened opened => TypedResults.Created($"/api/customers/{id}", opened.Response),
            OpenAccountOutcome.Invalid invalid => TypedResults.ValidationProblem(
                invalid.Errors,
                detail: "The account could not be opened. Correct the highlighted fields and submit again."),
            OpenAccountOutcome.CustomerNotFound => ApiProblems.CustomerNotFound(id),
            _ => throw new InvalidOperationException($"Unhandled outcome {outcome.GetType().Name}."),
        };
    }

    private static string EscapeLike(string value) =>
        value.Replace("\\", "\\\\").Replace("%", "\\%").Replace("_", "\\_");
}
