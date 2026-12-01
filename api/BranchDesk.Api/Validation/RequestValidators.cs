using System.Globalization;
using BranchDesk.Api.Contracts;
using BranchDesk.Api.Domain;

namespace BranchDesk.Api.Validation;

/// <summary>Validators for the small CRM write endpoints (interactions and follow-up tasks).</summary>
public static class RequestValidators
{
    public const int MinimumSummaryLength = 3;
    public const int MaximumSummaryLength = 1000;
    public const int MinimumTitleLength = 3;
    public const int MaximumTitleLength = 200;

    public static ValidationErrors Validate(LogInteractionRequest request, out InteractionType type, out string summary)
    {
        var errors = new ValidationErrors();

        if (!EnumParser.TryParse(request.Type, out type))
        {
            errors.Add("type", $"Type must be one of: {EnumParser.Options<InteractionType>()}.");
        }

        summary = (request.Summary ?? string.Empty).Trim();
        if (summary.Length < MinimumSummaryLength)
        {
            errors.Add("summary", $"Summary must be at least {MinimumSummaryLength} characters.");
        }
        else if (summary.Length > MaximumSummaryLength)
        {
            errors.Add("summary", $"Summary must be {MaximumSummaryLength} characters or fewer.");
        }

        return errors;
    }

    public static ValidationErrors Validate(
        CreateFollowUpTaskRequest request,
        DateOnly today,
        out string title,
        out DateOnly dueDate)
    {
        var errors = new ValidationErrors();

        title = (request.Title ?? string.Empty).Trim();
        if (title.Length < MinimumTitleLength)
        {
            errors.Add("title", $"Title must be at least {MinimumTitleLength} characters.");
        }
        else if (title.Length > MaximumTitleLength)
        {
            errors.Add("title", $"Title must be {MaximumTitleLength} characters or fewer.");
        }

        dueDate = default;
        if (string.IsNullOrWhiteSpace(request.DueDate))
        {
            errors.Add("dueDate", "Due date is required.");
        }
        else if (!DateOnly.TryParseExact(
            request.DueDate.Trim(),
            "yyyy-MM-dd",
            CultureInfo.InvariantCulture,
            DateTimeStyles.None,
            out dueDate))
        {
            errors.Add("dueDate", "Due date must be a valid date in yyyy-MM-dd format.");
        }
        else if (dueDate < today.AddDays(-1))
        {
            // One day of grace: a banker whose device is a time zone behind the branch can
            // still pick "today" on their own calendar.
            errors.Add("dueDate", "Due date cannot be in the past.");
        }
        else if (dueDate > today.AddYears(2))
        {
            errors.Add("dueDate", "Due date must be within the next two years.");
        }

        return errors;
    }

    public static ValidationErrors Validate(UpdateFollowUpTaskRequest request, out FollowUpStatus status)
    {
        var errors = new ValidationErrors();

        if (!EnumParser.TryParse(request.Status, out status))
        {
            errors.Add("status", $"Status must be one of: {EnumParser.Options<FollowUpStatus>()}.");
        }

        return errors;
    }
}
