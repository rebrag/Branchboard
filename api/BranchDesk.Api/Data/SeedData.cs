using System.Text.Json;
using System.Text.Json.Serialization;
using BranchDesk.Api.Domain;

namespace BranchDesk.Api.Data;

/// <summary>
/// Shape of the shared seed file (<c>web/src/mocks/seed.json</c>, embedded into this assembly).
/// Dates are offsets from "today" so a freshly seeded demo always has work due today.
/// </summary>
public sealed record SeedFile(List<SeedCustomer> Customers);

public sealed record SeedCustomer(
    string FirstName,
    string LastName,
    string Email,
    string Phone,
    string Address,
    DateOnly DateOfBirth,
    DateOnly CustomerSince,
    string MaskedSsn,
    CustomerSegment Segment,
    List<SeedAccount> Accounts,
    List<SeedInteraction> Interactions,
    List<SeedTask> Tasks);

public sealed record SeedAccount(
    AccountType Type,
    string Nickname,
    string Last4,
    decimal Balance,
    int OpenedDaysAgo,
    AccountStatus Status,
    AccountOwnership Ownership,
    string? JointOwnerName = null,
    int? TermMonths = null);

public sealed record SeedInteraction(
    InteractionType Type,
    string Summary,
    string CreatedBy,
    int DaysAgo,
    int Hour,
    int Minute = 0);

public sealed record SeedTask(string Title, int DueInDays, FollowUpStatus Status, int CreatedDaysAgo);

public static class SeedData
{
    private const string ResourceName = "BranchDesk.Api.seed.json";

    private static readonly JsonSerializerOptions SerializerOptions = new(JsonSerializerDefaults.Web)
    {
        Converters = { new JsonStringEnumConverter() },
    };

    private static readonly Lazy<SeedFile> Cached = new(Read);

    public static SeedFile Load() => Cached.Value;

    private static SeedFile Read()
    {
        using var stream = typeof(SeedData).Assembly.GetManifestResourceStream(ResourceName)
            ?? throw new InvalidOperationException($"Embedded seed resource '{ResourceName}' was not found.");

        var seed = JsonSerializer.Deserialize<SeedFile>(stream, SerializerOptions)
            ?? throw new InvalidOperationException("Seed file is empty.");

        if (seed.Customers is not { Count: > 0 })
        {
            throw new InvalidOperationException("Seed file contains no customers.");
        }

        return seed;
    }
}
