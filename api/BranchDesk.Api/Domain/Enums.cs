namespace BranchDesk.Api.Domain;

public enum CustomerSegment
{
    Retail,
    SmallBusiness,
}

public enum AccountType
{
    Checking,
    Savings,
    CD,
}

public enum AccountStatus
{
    Active,
    Dormant,
    Closed,
}

public enum AccountOwnership
{
    Individual,
    Joint,
}

public enum InteractionType
{
    BranchVisit,
    PhoneCall,
    Email,
    Note,
}

public enum FollowUpStatus
{
    Open,
    Done,
}

/// <summary>How the opening deposit for a new account is funded.</summary>
public enum FundingSource
{
    Cash,
    Transfer,
}

/// <summary>Government ID presented during the in-branch identity check.</summary>
public enum IdType
{
    DriversLicense,
    StateId,
    Passport,
    MilitaryId,
}

/// <summary>Relationship of a joint owner to the primary account holder.</summary>
public enum OwnerRelationship
{
    Spouse,
    DomesticPartner,
    Parent,
    Child,
    Sibling,
    BusinessPartner,
    Other,
}
