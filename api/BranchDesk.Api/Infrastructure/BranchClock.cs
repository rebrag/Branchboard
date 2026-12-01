using Microsoft.Extensions.Options;

namespace BranchDesk.Api.Infrastructure;

/// <summary>
/// Time as the branch sees it. "Due today" and "overdue" are business-date questions, and a
/// branch's business date follows its local time zone, not the server's (UTC on Azure).
/// </summary>
public sealed class BranchClock
{
    private readonly TimeProvider _timeProvider;
    private readonly TimeZoneInfo _timeZone;

    public BranchClock(TimeProvider timeProvider, IOptions<BranchOptions> options, ILogger<BranchClock> logger)
    {
        _timeProvider = timeProvider;
        _timeZone = ResolveTimeZone(options.Value.TimeZone, logger);
    }

    public DateTime UtcNow => _timeProvider.GetUtcNow().UtcDateTime;

    /// <summary>The branch's current business date.</summary>
    public DateOnly Today =>
        DateOnly.FromDateTime(TimeZoneInfo.ConvertTime(_timeProvider.GetUtcNow(), _timeZone).DateTime);

    private static TimeZoneInfo ResolveTimeZone(string id, ILogger logger)
    {
        try
        {
            return TimeZoneInfo.FindSystemTimeZoneById(id);
        }
        catch (Exception exception) when (exception is TimeZoneNotFoundException or InvalidTimeZoneException)
        {
            logger.LogWarning(exception, "Unknown branch time zone '{TimeZone}'. Falling back to UTC.", id);
            return TimeZoneInfo.Utc;
        }
    }
}
