using Microsoft.AspNetCore.Http.HttpResults;

namespace BranchDesk.Api.Endpoints;

internal static class ApiProblems
{
    public static ProblemHttpResult CustomerNotFound(int id) => TypedResults.Problem(
        statusCode: StatusCodes.Status404NotFound,
        title: "Customer not found",
        detail: $"No customer exists with id {id}.");

    public static ProblemHttpResult TaskNotFound(int id) => TypedResults.Problem(
        statusCode: StatusCodes.Status404NotFound,
        title: "Follow-up task not found",
        detail: $"No follow-up task exists with id {id}.");
}
