using BranchDesk.Api.Contracts;
using BranchDesk.Api.Data;
using Microsoft.AspNetCore.Http.HttpResults;

namespace BranchDesk.Api.Endpoints;

internal static class DemoEndpoints
{
    public const string ResetRateLimitPolicy = "demo-reset";

    public static RouteGroupBuilder MapDemoEndpoints(this RouteGroupBuilder api)
    {
        api.MapPost("/demo/reset", ResetDemoData)
            .WithTags("Demo")
            .WithName("ResetDemoData")
            .WithSummary("Wipe the database and reload the fictional seed data. Rate limited.")
            .RequireRateLimiting(ResetRateLimitPolicy)
            .ProducesProblem(StatusCodes.Status429TooManyRequests);

        return api;
    }

    private static async Task<Ok<DemoResetResponse>> ResetDemoData(
        DatabaseSeeder seeder,
        CancellationToken cancellationToken)
    {
        var summary = await seeder.ResetAsync(cancellationToken);

        return TypedResults.Ok(new DemoResetResponse(
            summary.SeededAt,
            summary.Customers,
            summary.Accounts,
            summary.Interactions,
            summary.Tasks));
    }
}
