namespace BranchDesk.Api.Domain;

public sealed class Customer
{
    public int Id { get; set; }

    public required string FirstName { get; set; }

    public required string LastName { get; set; }

    public required string Email { get; set; }

    public required string Phone { get; set; }

    public required string Address { get; set; }

    public DateOnly DateOfBirth { get; set; }

    public DateOnly CustomerSince { get; set; }

    /// <summary>
    /// Masked display value only, for example <c>***-**-1234</c>. A full SSN is never stored,
    /// generated or accepted anywhere in this system.
    /// </summary>
    public required string MaskedSsn { get; set; }

    public CustomerSegment Segment { get; set; }

    public List<Account> Accounts { get; } = [];

    public List<Interaction> Interactions { get; } = [];

    public List<FollowUpTask> Tasks { get; } = [];
}
