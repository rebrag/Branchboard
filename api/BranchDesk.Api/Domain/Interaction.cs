namespace BranchDesk.Api.Domain;

public sealed class Interaction
{
    public int Id { get; set; }

    public int CustomerId { get; set; }

    public Customer? Customer { get; set; }

    public InteractionType Type { get; set; }

    public required string Summary { get; set; }

    public required string CreatedBy { get; set; }

    public DateTime CreatedAt { get; set; }
}
