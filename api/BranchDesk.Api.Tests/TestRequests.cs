using BranchDesk.Api.Contracts;

namespace BranchDesk.Api.Tests;

internal static class TestRequests
{
    /// <summary>A complete, valid application: individual Savings account, $500 in cash.</summary>
    public static OpenAccountRequest ValidOpenAccount() => new(
        ProductType: "Savings",
        TermMonths: null,
        Nickname: "Emergency Fund",
        Identity: new IdentityCheckRequest(
            GovernmentIdVerified: true,
            AddressVerified: true,
            OfacCheckPassed: true,
            IdType: "DriversLicense",
            IdLast4: "4821"),
        Ownership: "Individual",
        JointOwnerName: null,
        JointOwnerRelationship: null,
        Disclosures: new DisclosureAcknowledgmentsRequest(
            AccountAgreement: true,
            FeeSchedule: true,
            PrivacyNotice: true),
        OpeningDeposit: 500m,
        FundingSource: "Cash",
        FundingAccountId: null);
}
