namespace BranchDesk.Api.Domain;

/// <summary>
/// Single-row bookkeeping for the public demo: records when the database was last seeded so
/// the app can refresh stale demo data (tasks "due today", accounts "opened this week").
/// </summary>
public sealed class DemoState
{
    public const int SingletonId = 1;

    public int Id { get; set; } = SingletonId;

    /// <summary>Branch business date the seed data was generated relative to.</summary>
    public DateOnly SeededOn { get; set; }

    public DateTime SeededAt { get; set; }
}
