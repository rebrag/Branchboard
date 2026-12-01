namespace BranchDesk.Api.Domain;

public sealed class FollowUpTask
{
    public int Id { get; set; }

    public int CustomerId { get; set; }

    public Customer? Customer { get; set; }

    public required string Title { get; set; }

    public DateOnly DueDate { get; set; }

    public FollowUpStatus Status { get; set; }

    public DateTime CreatedAt { get; set; }
}
