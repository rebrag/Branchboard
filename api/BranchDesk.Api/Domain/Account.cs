namespace BranchDesk.Api.Domain;

public sealed class Account
{
    public int Id { get; set; }

    public int CustomerId { get; set; }

    public Customer? Customer { get; set; }

    public AccountType Type { get; set; }

    public required string Nickname { get; set; }

    /// <summary>Masked account number, for example <c>****4821</c>. Full numbers are never stored.</summary>
    public required string MaskedNumber { get; set; }

    public decimal Balance { get; set; }

    public DateTime OpenedAt { get; set; }

    public AccountStatus Status { get; set; }

    public AccountOwnership Ownership { get; set; }

    public string? JointOwnerName { get; set; }

    /// <summary>Term in months. Only set for certificates of deposit.</summary>
    public int? TermMonths { get; set; }
}
