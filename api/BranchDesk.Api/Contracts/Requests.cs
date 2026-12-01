namespace BranchDesk.Api.Contracts;

// Request models are deliberately loose (nullable, enum-like values as strings). A missing or
// misspelled value then reaches the validators and comes back as a field-level message in a
// 400 ValidationProblemDetails, instead of failing JSON binding with a generic error.

/// <param name="Type">BranchVisit, PhoneCall, Email or Note.</param>
/// <param name="Summary">What happened, in the banker's words.</param>
public sealed record LogInteractionRequest(string? Type, string? Summary);

/// <param name="Title">What needs to be done.</param>
/// <param name="DueDate">ISO date, <c>yyyy-MM-dd</c>.</param>
public sealed record CreateFollowUpTaskRequest(string? Title, string? DueDate);

/// <param name="Status">Open or Done.</param>
public sealed record UpdateFollowUpTaskRequest(string? Status);

/// <summary>The in-branch account-opening submission, one section per wizard step.</summary>
/// <param name="ProductType">Checking, Savings or CD.</param>
/// <param name="TermMonths">Required for CD (6, 12 or 24). Must be omitted otherwise.</param>
/// <param name="Nickname">Optional display name for the account.</param>
/// <param name="Identity">The banker's identity-check attestations.</param>
/// <param name="Ownership">Individual or Joint.</param>
/// <param name="JointOwnerName">Required when ownership is Joint.</param>
/// <param name="JointOwnerRelationship">Required when ownership is Joint.</param>
/// <param name="Disclosures">Acknowledgment of each required disclosure.</param>
/// <param name="OpeningDeposit">Must meet the product minimum.</param>
/// <param name="FundingSource">Cash or Transfer.</param>
/// <param name="FundingAccountId">The customer's account to debit. Required for Transfer.</param>
public sealed record OpenAccountRequest(
    string? ProductType,
    int? TermMonths,
    string? Nickname,
    IdentityCheckRequest? Identity,
    string? Ownership,
    string? JointOwnerName,
    string? JointOwnerRelationship,
    DisclosureAcknowledgmentsRequest? Disclosures,
    decimal? OpeningDeposit,
    string? FundingSource,
    int? FundingAccountId);

/// <param name="GovernmentIdVerified">Banker inspected a valid government-issued photo ID.</param>
/// <param name="AddressVerified">Banker confirmed the customer's current address.</param>
/// <param name="OfacCheckPassed">OFAC screening returned no match (simulated in this demo).</param>
/// <param name="IdType">DriversLicense, StateId, Passport or MilitaryId.</param>
/// <param name="IdLast4">Last four characters of the ID number. Never the full number.</param>
public sealed record IdentityCheckRequest(
    bool GovernmentIdVerified,
    bool AddressVerified,
    bool OfacCheckPassed,
    string? IdType,
    string? IdLast4);

public sealed record DisclosureAcknowledgmentsRequest(bool AccountAgreement, bool FeeSchedule, bool PrivacyNotice);
