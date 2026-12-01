using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;
using BranchDesk.Api.Contracts;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Data.Sqlite;

namespace BranchDesk.Api.Tests;

/// <summary>
/// Boots the real API in memory against its own throwaway SQLite file, seeded exactly as in
/// production. Each test class gets a fresh factory, so classes are isolated from one another.
/// </summary>
public sealed class BranchDeskApiFactory : WebApplicationFactory<Program>
{
    public const string AllowedOrigin = "https://branch-desk.example.test";

    public static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web)
    {
        Converters = { new JsonStringEnumConverter() },
    };

    private readonly string _databasePath = Path.Combine(
        Path.GetTempPath(),
        "branchdesk-tests",
        $"{Guid.NewGuid():N}.db");

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment("Testing");
        builder.UseSetting("DATABASE_PATH", _databasePath);
        builder.UseSetting("ALLOWED_ORIGINS", AllowedOrigin);
    }

    protected override void Dispose(bool disposing)
    {
        base.Dispose(disposing);

        if (!disposing)
        {
            return;
        }

        SqliteConnection.ClearAllPools();
        try
        {
            File.Delete(_databasePath);
        }
        catch (IOException)
        {
            // Best effort: a leftover temp file must not fail the test run.
        }
    }
}

internal static class HttpClientExtensions
{
    public static async Task<T> GetRequiredAsync<T>(this HttpClient client, string url)
    {
        var value = await client.GetFromJsonAsync<T>(url, BranchDeskApiFactory.Json);
        return value ?? throw new InvalidOperationException($"GET {url} returned an empty body.");
    }

    public static async Task<T> ReadRequiredAsync<T>(this HttpResponseMessage response)
    {
        var value = await response.Content.ReadFromJsonAsync<T>(BranchDeskApiFactory.Json);
        return value ?? throw new InvalidOperationException("Response body was empty.");
    }

    public static Task<CustomerDetailDto> GetCustomerAsync(this HttpClient client, int id) =>
        client.GetRequiredAsync<CustomerDetailDto>($"/api/customers/{id}");
}
