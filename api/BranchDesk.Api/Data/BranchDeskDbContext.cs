using BranchDesk.Api.Domain;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage.ValueConversion;

namespace BranchDesk.Api.Data;

public sealed class BranchDeskDbContext(DbContextOptions<BranchDeskDbContext> options) : DbContext(options)
{
    public DbSet<Customer> Customers => Set<Customer>();

    public DbSet<Account> Accounts => Set<Account>();

    public DbSet<Interaction> Interactions => Set<Interaction>();

    public DbSet<FollowUpTask> FollowUpTasks => Set<FollowUpTask>();

    public DbSet<DemoState> DemoState => Set<DemoState>();

    protected override void ConfigureConventions(ModelConfigurationBuilder configurationBuilder)
    {
        // SQLite has no date/time type. Values round-trip as text and come back with
        // DateTimeKind.Unspecified, which would serialize without a "Z" and be read as local
        // time by browsers. Everything in this app is UTC, so stamp it on the way out.
        configurationBuilder.Properties<DateTime>().HaveConversion<UtcDateTimeConverter>();

        // Store enums by name so the database stays readable and reordering members is safe.
        configurationBuilder.Properties<CustomerSegment>().HaveConversion<string>().HaveMaxLength(32);
        configurationBuilder.Properties<AccountType>().HaveConversion<string>().HaveMaxLength(32);
        configurationBuilder.Properties<AccountStatus>().HaveConversion<string>().HaveMaxLength(32);
        configurationBuilder.Properties<AccountOwnership>().HaveConversion<string>().HaveMaxLength(32);
        configurationBuilder.Properties<InteractionType>().HaveConversion<string>().HaveMaxLength(32);
        configurationBuilder.Properties<FollowUpStatus>().HaveConversion<string>().HaveMaxLength(32);
    }

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<Customer>(customer =>
        {
            customer.Property(c => c.FirstName).HasMaxLength(100);
            customer.Property(c => c.LastName).HasMaxLength(100);
            customer.Property(c => c.Email).HasMaxLength(254);
            customer.Property(c => c.Phone).HasMaxLength(32);
            customer.Property(c => c.Address).HasMaxLength(300);
            customer.Property(c => c.MaskedSsn).HasMaxLength(11);
            customer.HasIndex(c => new { c.LastName, c.FirstName });
            customer.HasIndex(c => c.Email);

            customer.HasMany(c => c.Accounts)
                .WithOne(a => a.Customer)
                .HasForeignKey(a => a.CustomerId)
                .OnDelete(DeleteBehavior.Cascade);

            customer.HasMany(c => c.Interactions)
                .WithOne(i => i.Customer)
                .HasForeignKey(i => i.CustomerId)
                .OnDelete(DeleteBehavior.Cascade);

            customer.HasMany(c => c.Tasks)
                .WithOne(t => t.Customer)
                .HasForeignKey(t => t.CustomerId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<Account>(account =>
        {
            account.Property(a => a.Nickname).HasMaxLength(ProductRules.MaximumNicknameLength);
            account.Property(a => a.MaskedNumber).HasMaxLength(16);
            account.Property(a => a.JointOwnerName).HasMaxLength(100);
            account.HasIndex(a => a.OpenedAt);
        });

        modelBuilder.Entity<Interaction>(interaction =>
        {
            interaction.Property(i => i.Summary).HasMaxLength(1000);
            interaction.Property(i => i.CreatedBy).HasMaxLength(100);
            interaction.HasIndex(i => new { i.CustomerId, i.CreatedAt });
        });

        modelBuilder.Entity<FollowUpTask>(task =>
        {
            task.Property(t => t.Title).HasMaxLength(200);
            task.HasIndex(t => new { t.Status, t.DueDate });
        });

        modelBuilder.Entity<DemoState>(state =>
        {
            state.Property(s => s.Id).ValueGeneratedNever();
        });
    }

    private sealed class UtcDateTimeConverter() : ValueConverter<DateTime, DateTime>(
        value => value.Kind == DateTimeKind.Utc ? value : value.ToUniversalTime(),
        value => DateTime.SpecifyKind(value, DateTimeKind.Utc));
}
