using System.Text.Json.Serialization;
using System.Threading.RateLimiting;
using BranchDesk.Api.Contracts;
using BranchDesk.Api.Data;
using BranchDesk.Api.Endpoints;
using BranchDesk.Api.Infrastructure;
using BranchDesk.Api.Services;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;

var builder = WebApplication.CreateBuilder(args);

// --- Data ---------------------------------------------------------------------------------
// Resolved before the container is built so the app fails fast if nowhere is writable.
var database = DatabaseLocation.Resolve(builder.Configuration, builder.Environment);

builder.Services.AddDbContext<BranchDeskDbContext>(options => options.UseSqlite(database.ConnectionString));
builder.Services.AddScoped<DatabaseSeeder>();
builder.Services.AddScoped<AccountOpeningService>();

// --- Branch context -----------------------------------------------------------------------
builder.Services.Configure<BranchOptions>(builder.Configuration.GetSection(BranchOptions.SectionName));
builder.Services.AddSingleton(TimeProvider.System);
builder.Services.AddSingleton<BranchClock>();

// --- HTTP ---------------------------------------------------------------------------------
builder.Services.ConfigureHttpJsonOptions(options =>
{
    // Enums travel as names ("Savings"), never as numbers.
    options.SerializerOptions.Converters.Add(new JsonStringEnumConverter());
});

// Surface binding failures (malformed JSON, wrong types) as exceptions in every environment so
// GlobalExceptionHandler can answer with a consistent ProblemDetails 400.
builder.Services.Configure<RouteHandlerOptions>(options => options.ThrowOnBadRequest = true);

builder.Services.AddProblemDetails(options =>
{
    options.CustomizeProblemDetails = context =>
    {
        context.ProblemDetails.Instance ??= context.HttpContext.Request.Path;
        context.ProblemDetails.Extensions.TryAdd("traceId", context.HttpContext.TraceIdentifier);
    };
});
builder.Services.AddExceptionHandler<GlobalExceptionHandler>();

builder.Services.AddBranchDeskCors(builder.Configuration);

builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;

    // The reset endpoint is public and rewrites the whole database, so cap how often it can run.
    options.AddFixedWindowLimiter(DemoEndpoints.ResetRateLimitPolicy, limiter =>
    {
        limiter.PermitLimit = 5;
        limiter.Window = TimeSpan.FromMinutes(1);
        limiter.QueueLimit = 0;
        limiter.QueueProcessingOrder = QueueProcessingOrder.OldestFirst;
    });
});

builder.Services.AddOpenApi(options =>
{
    options.AddDocumentTransformer((document, _, _) =>
    {
        document.Info.Title = "Branch Desk API";
        document.Info.Version = "v1";
        document.Info.Description =
            "Backend for Branch Desk, an internal CRM and in-branch account-opening demo for the " +
            "fictional Harborline Bank. All customers, accounts and balances are fake.";
        return Task.CompletedTask;
    });
});

var app = builder.Build();

// --- Pipeline -----------------------------------------------------------------------------
app.UseExceptionHandler();
app.UseStatusCodePages();
app.UseCors();
app.UseRateLimiter();

// OpenAPI and Swagger UI stay on in production on purpose: this is a public portfolio demo
// and the API surface is part of what is being shown.
app.MapOpenApi();
app.UseSwaggerUI(options =>
{
    options.SwaggerEndpoint("/openapi/v1.json", "Branch Desk API v1");
    options.DocumentTitle = "Branch Desk API";
});

app.MapGet("/", () => Results.Redirect("/swagger")).ExcludeFromDescription();

app.MapGet("/health", (BranchClock clock) => TypedResults.Ok(new HealthResponse("Healthy", clock.UtcNow)))
    .WithTags("Health")
    .WithName("Health")
    .WithSummary("Liveness check. Also useful for waking a sleeping free-tier instance.");

var api = app.MapGroup("/api");
api.MapCustomerEndpoints();
api.MapTaskEndpoints();
api.MapDashboardEndpoints();
api.MapDemoEndpoints();

// --- Startup ------------------------------------------------------------------------------
if (database.Warning is not null)
{
    app.Logger.LogWarning("{Warning}", database.Warning);
}

app.Logger.LogInformation("SQLite database: {DatabasePath}", database.Path);

var allowedOrigins = CorsConfiguration.ParseOrigins(app.Configuration[CorsConfiguration.SettingName]);
if (allowedOrigins.Length == 0)
{
    app.Logger.LogWarning(
        "{Setting} is not set. Browsers on other origins will be blocked by CORS.",
        CorsConfiguration.SettingName);
}
else
{
    app.Logger.LogInformation("CORS allowed origins: {Origins}", string.Join(", ", allowedOrigins));
}

await using (var scope = app.Services.CreateAsyncScope())
{
    var seeder = scope.ServiceProvider.GetRequiredService<DatabaseSeeder>();
    await seeder.InitializeAsync(app.Configuration.GetValue("Demo:ReseedDailyOnStartup", defaultValue: true));
}

await app.RunAsync();
