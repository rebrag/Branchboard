using Microsoft.Data.Sqlite;

namespace BranchDesk.Api.Data;

/// <summary>Where the SQLite file lives, and how we got there.</summary>
public sealed record DatabaseLocation(string Path, string ConnectionString, string? Warning)
{
    private const string FileName = "branchdesk.db";

    /// <summary>
    /// Picks a writable location for the SQLite file:
    /// <list type="number">
    ///   <item><c>DATABASE_PATH</c> when configured.</item>
    ///   <item><c>/home/data</c> on Azure App Service. <c>/home</c> is the persistent, writable
    ///   share; the deployed app folder itself may be read-only (run-from-package).</item>
    ///   <item><c>App_Data</c> under the content root for local development.</item>
    /// </list>
    /// If the preferred location cannot be written to, falls back to the temp directory so the
    /// demo still starts. Temp storage is not persistent, which is acceptable because the
    /// database is recreated and reseeded on startup whenever it is missing.
    /// </summary>
    public static DatabaseLocation Resolve(IConfiguration configuration, IHostEnvironment environment)
    {
        var configured = configuration["DATABASE_PATH"];
        var onAppService = !string.IsNullOrEmpty(Environment.GetEnvironmentVariable("WEBSITE_SITE_NAME"));

        string preferred;
        if (!string.IsNullOrWhiteSpace(configured))
        {
            preferred = configured.Trim();
        }
        else if (onAppService && !OperatingSystem.IsWindows())
        {
            preferred = $"/home/data/{FileName}";
        }
        else
        {
            preferred = System.IO.Path.Combine(environment.ContentRootPath, "App_Data", FileName);
        }

        preferred = System.IO.Path.GetFullPath(preferred);
        if (TryPrepare(preferred, out var preferredError))
        {
            return Create(preferred, warning: null);
        }

        var fallback = System.IO.Path.Combine(System.IO.Path.GetTempPath(), "branchdesk", FileName);
        if (TryPrepare(fallback, out var fallbackError))
        {
            return Create(
                fallback,
                $"Could not use '{preferred}' for SQLite ({preferredError}). Falling back to non-persistent '{fallback}'.");
        }

        throw new InvalidOperationException(
            $"No writable location for the SQLite database. Tried '{preferred}' ({preferredError}) and '{fallback}' ({fallbackError}).");
    }

    private static DatabaseLocation Create(string path, string? warning) =>
        new(path, BuildConnectionString(path), warning);

    private static string BuildConnectionString(string path) =>
        new SqliteConnectionStringBuilder { DataSource = path }.ToString();

    /// <summary>
    /// Creates the directory and proves the file can actually take a write lock. Doing a real
    /// write (rather than checking permissions) also catches file shares that cannot lock.
    /// Creating the file up front has a second purpose: EF Core only switches a database to
    /// write-ahead logging when it creates the file itself, and we want rollback-journal mode.
    /// </summary>
    private static bool TryPrepare(string path, out string? error)
    {
        try
        {
            var directory = System.IO.Path.GetDirectoryName(path);
            if (!string.IsNullOrEmpty(directory))
            {
                Directory.CreateDirectory(directory);
            }

            using var connection = new SqliteConnection(
                new SqliteConnectionStringBuilder { DataSource = path, Pooling = false }.ToString());
            connection.Open();

            using var command = connection.CreateCommand();
            command.CommandText = "PRAGMA journal_mode=DELETE; PRAGMA user_version=1;";
            command.ExecuteNonQuery();

            error = null;
            return true;
        }
        catch (Exception exception) when (exception is SqliteException or IOException or UnauthorizedAccessException)
        {
            error = exception.Message;
            return false;
        }
    }
}
