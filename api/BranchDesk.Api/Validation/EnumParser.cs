namespace BranchDesk.Api.Validation;

public static class EnumParser
{
    /// <summary>
    /// Parses an enum by exact member name. Unlike <see cref="Enum.TryParse{TEnum}(string, out TEnum)"/>,
    /// this rejects numeric strings ("1") and undefined values, so only documented names get through.
    /// </summary>
    public static bool TryParse<TEnum>(string? value, out TEnum result)
        where TEnum : struct, Enum
    {
        result = default;
        if (string.IsNullOrWhiteSpace(value))
        {
            return false;
        }

        foreach (var name in Enum.GetNames<TEnum>())
        {
            if (string.Equals(name, value.Trim(), StringComparison.Ordinal))
            {
                result = Enum.Parse<TEnum>(name);
                return true;
            }
        }

        return false;
    }

    public static string Options<TEnum>()
        where TEnum : struct, Enum => string.Join(", ", Enum.GetNames<TEnum>());
}
