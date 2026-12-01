namespace BranchDesk.Api.Infrastructure;

/// <summary>
/// The branch this deployment serves and the banker using it. There is no real sign-in in
/// this demo: the banker is fixed configuration, and is the seam where Entra ID claims would
/// plug in.
/// </summary>
public sealed class BranchOptions
{
    public const string SectionName = "Branch";

    public string BankName { get; set; } = "Harborline Bank";

    public string BranchName { get; set; } = "Downtown Branch";

    public string BankerName { get; set; } = "Jordan Lee";

    public string BankerTitle { get; set; } = "Personal Banker";

    /// <summary>IANA time zone of the branch. Drives the business date ("today").</summary>
    public string TimeZone { get; set; } = "America/New_York";
}
