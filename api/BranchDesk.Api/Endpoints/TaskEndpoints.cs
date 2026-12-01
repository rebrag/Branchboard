using BranchDesk.Api.Contracts;
using BranchDesk.Api.Data;
using BranchDesk.Api.Validation;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.EntityFrameworkCore;

namespace BranchDesk.Api.Endpoints;

internal static class TaskEndpoints
{
    public static RouteGroupBuilder MapTaskEndpoints(this RouteGroupBuilder api)
    {
        api.MapPatch("/tasks/{id:int}", UpdateTask)
            .WithTags("Follow-up tasks")
            .WithName("UpdateFollowUpTask")
            .WithSummary("Change a follow-up task's status (mark it Done, or reopen it).")
            .ProducesProblem(StatusCodes.Status404NotFound);

        return api;
    }

    private static async Task<Results<Ok<FollowUpTaskDto>, ValidationProblem, ProblemHttpResult>> UpdateTask(
        int id,
        UpdateFollowUpTaskRequest request,
        BranchDeskDbContext db,
        CancellationToken cancellationToken)
    {
        var errors = RequestValidators.Validate(request, out var status);
        if (!errors.IsEmpty)
        {
            return TypedResults.ValidationProblem(errors.ToDictionary());
        }

        var task = await db.FollowUpTasks.FirstOrDefaultAsync(t => t.Id == id, cancellationToken);
        if (task is null)
        {
            return ApiProblems.TaskNotFound(id);
        }

        task.Status = status;
        await db.SaveChangesAsync(cancellationToken);

        return TypedResults.Ok(task.ToDto());
    }
}
