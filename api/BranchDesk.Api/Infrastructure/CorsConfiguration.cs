namespace BranchDesk.Api.Infrastructure;

/// <summary>
/// CORS driven by the <c>ALLOWED_ORIGINS</c> setting: a comma-separated list of origins such as
/// <c>https://branch-desk.vercel.app</c>. A wildcard subdomain (<c>https://*.vercel.app</c>) is
/// also accepted, which is handy for Vercel preview deployments.
/// </summary>
public static class CorsConfiguration
{
    public const string SettingName = "ALLOWED_ORIGINS";

    public static string[] ParseOrigins(string? value) =>
        (value ?? string.Empty)
            .Split([',', ';'], StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
            .Select(origin => origin.TrimEnd('/'))
            .Where(origin => origin.Length > 0)
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToArray();

    public static IServiceCollection AddBranchDeskCors(this IServiceCollection services, IConfiguration configuration)
    {
        var origins = ParseOrigins(configuration[SettingName]);

        services.AddCors(options =>
        {
            options.AddDefaultPolicy(policy =>
            {
                // With no origins configured the policy allows nothing, which is the safe default.
                policy.WithOrigins(origins)
                    .SetIsOriginAllowedToAllowWildcardSubdomains()
                    .AllowAnyHeader()
                    .AllowAnyMethod()
                    .SetPreflightMaxAge(TimeSpan.FromHours(1));
            });
        });

        return services;
    }
}
