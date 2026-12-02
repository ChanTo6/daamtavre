using daasrule.api.Models;
using daasrule.api.Models.Enums;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;

namespace daasrule.api.Data;

public class ApplicationDbContext : IdentityDbContext<ApplicationUser>
{
    public ApplicationDbContext(DbContextOptions<ApplicationDbContext> options)
        : base(options)
    {
    }

    public DbSet<MusicProject> MusicProjects => Set<MusicProject>();
    public DbSet<ProjectAsset> ProjectAssets => Set<ProjectAsset>();
    public DbSet<CollaborationRequest> CollaborationRequests => Set<CollaborationRequest>();
    public DbSet<ProjectComment> ProjectComments => Set<ProjectComment>();
    public DbSet<ProjectVersion> ProjectVersions => Set<ProjectVersion>();
    public DbSet<ProjectRating> ProjectRatings => Set<ProjectRating>();
    public DbSet<ContentReport> ContentReports => Set<ContentReport>();
    public DbSet<UserBlock> UserBlocks => Set<UserBlock>();
    public DbSet<RefreshToken> RefreshTokens => Set<RefreshToken>();

    protected override void OnModelCreating(ModelBuilder builder)
    {
        base.OnModelCreating(builder);

        builder.Entity<MusicProject>()
            .HasOne(p => p.Owner)
            .WithMany(u => u.MusicProjects)
            .HasForeignKey(p => p.OwnerId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.Entity<MusicProject>()
            .HasOne(p => p.ParentProject)
            .WithMany(p => p.Derivatives)
            .HasForeignKey(p => p.ParentProjectId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.Entity<ProjectAsset>()
            .HasOne(a => a.Project)
            .WithMany(p => p.Assets)
            .HasForeignKey(a => a.ProjectId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.Entity<ProjectAsset>()
            .HasOne(a => a.UploadedBy)
            .WithMany()
            .HasForeignKey(a => a.UploadedById)
            .OnDelete(DeleteBehavior.Restrict);

        builder.Entity<CollaborationRequest>()
            .HasOne(c => c.Project)
            .WithMany(p => p.CollaborationRequests)
            .HasForeignKey(c => c.ProjectId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.Entity<CollaborationRequest>()
            .HasOne(c => c.Requester)
            .WithMany(u => u.CollaborationRequests)
            .HasForeignKey(c => c.RequesterId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.Entity<ProjectComment>()
            .HasOne(c => c.Project)
            .WithMany(p => p.Comments)
            .HasForeignKey(c => c.ProjectId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.Entity<ProjectComment>()
            .HasOne(c => c.Author)
            .WithMany(u => u.Comments)
            .HasForeignKey(c => c.AuthorId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.Entity<ProjectComment>()
            .HasOne(c => c.ParentComment)
            .WithMany(c => c.Replies)
            .HasForeignKey(c => c.ParentCommentId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.Entity<ProjectVersion>()
            .HasOne(v => v.Project)
            .WithMany(p => p.Versions)
            .HasForeignKey(v => v.ProjectId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.Entity<ProjectVersion>()
            .HasOne(v => v.CreatedBy)
            .WithMany()
            .HasForeignKey(v => v.CreatedById)
            .OnDelete(DeleteBehavior.Restrict);

        builder.Entity<ProjectAsset>()
            .HasOne(a => a.ProjectVersion)
            .WithMany(v => v.Assets)
            .HasForeignKey(a => a.ProjectVersionId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.Entity<ProjectRating>()
            .HasOne(r => r.Project)
            .WithMany()
            .HasForeignKey(r => r.ProjectId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.Entity<ProjectRating>()
            .HasOne(r => r.User)
            .WithMany()
            .HasForeignKey(r => r.UserId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.Entity<ProjectRating>()
            .HasIndex(r => new { r.ProjectId, r.UserId })
            .IsUnique();

        // EF only auto-indexes FK columns - these support the filter/sort columns the
        // browse/trending/community endpoints actually query on, which previously had no
        // index and would force a table scan as the catalog grows.
        builder.Entity<MusicProject>()
            .HasIndex(p => new { p.IsPublished, p.CreatedAt });

        builder.Entity<MusicProject>()
            .HasIndex(p => new { p.IsPublished, p.AverageRating });

        builder.Entity<ProjectComment>()
            .HasIndex(c => c.CreatedAt);

        builder.Entity<ProjectAsset>()
            .HasIndex(a => a.UploadStatus);

        builder.Entity<CollaborationRequest>()
            .HasIndex(c => new { c.ProjectId, c.Status });

        builder.Entity<CollaborationRequest>()
            .HasIndex(c => new { c.RequesterId, c.Status });

        // The controllers check for duplicates before inserting, but two concurrent requests can
        // both pass that check. These unique indexes are what actually guarantee it.
        builder.Entity<CollaborationRequest>()
            .HasIndex(c => new { c.ProjectId, c.RequesterId })
            .IsUnique()
            .HasFilter($"\"Status\" = {(int)CollaborationStatus.Pending}");

        builder.Entity<ProjectVersion>()
            .HasIndex(v => new { v.ProjectId, v.VersionNumber })
            .IsUnique();

        builder.Entity<ContentReport>()
            .HasIndex(r => new { r.ReporterId, r.TargetType, r.TargetId })
            .IsUnique()
            .HasFilter($"\"Status\" = {(int)ReportStatus.Pending}");

        // CommunityController.GetTrending runs correlated COUNT subqueries against these three
        // tables filtered by the FK plus a CreatedAt >= cutoff predicate - a bare FK index
        // (already there from the relationship) can satisfy the equality half but still has to
        // scan every row for that FK to apply the date filter. Composite indexes let the database
        // seek directly to the matching window instead.
        builder.Entity<ProjectRating>()
            .HasIndex(r => new { r.ProjectId, r.CreatedAt });

        builder.Entity<ProjectComment>()
            .HasIndex(c => new { c.ProjectId, c.CreatedAt });

        builder.Entity<MusicProject>()
            .HasIndex(p => new { p.ParentProjectId, p.CreatedAt });

        builder.Entity<ContentReport>()
            .HasOne(r => r.Reporter)
            .WithMany()
            .HasForeignKey(r => r.ReporterId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.Entity<ContentReport>()
            .HasOne(r => r.ReviewedBy)
            .WithMany()
            .HasForeignKey(r => r.ReviewedById)
            .OnDelete(DeleteBehavior.Restrict);

        // The moderation queue is always read as "pending, oldest first".
        builder.Entity<ContentReport>()
            .HasIndex(r => new { r.Status, r.CreatedAt });

        // Lets the duplicate-report check (same reporter, same target) seek instead of scan.
        builder.Entity<ContentReport>()
            .HasIndex(r => new { r.TargetType, r.TargetId });

        builder.Entity<UserBlock>()
            .HasOne(b => b.Blocker)
            .WithMany()
            .HasForeignKey(b => b.BlockerId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.Entity<UserBlock>()
            .HasOne(b => b.Blocked)
            .WithMany()
            .HasForeignKey(b => b.BlockedId)
            .OnDelete(DeleteBehavior.Restrict);

        // Blocking the same person twice is meaningless, and comment filtering looks blocks
        // up by (blocker, blocked) on every read.
        builder.Entity<UserBlock>()
            .HasIndex(b => new { b.BlockerId, b.BlockedId })
            .IsUnique();

        builder.Entity<RefreshToken>()
            .HasOne(t => t.User)
            .WithMany()
            .HasForeignKey(t => t.UserId)
            .OnDelete(DeleteBehavior.Cascade);

        // Every refresh redeems a token by its hash, so this has to be a seek.
        builder.Entity<RefreshToken>()
            .HasIndex(t => t.TokenHash)
            .IsUnique();

        builder.Entity<RefreshToken>()
            .HasIndex(t => new { t.UserId, t.ExpiresAt });

        builder.Entity<RefreshToken>()
            .Property(t => t.TokenHash)
            .HasMaxLength(64);

        builder.Entity<ContentReport>()
            .Property(r => r.Details)
            .HasMaxLength(1000);

        builder.Entity<ContentReport>()
            .Property(r => r.ResolutionNote)
            .HasMaxLength(1000);

        // These mirror the [MaxLength]/[StringLength] limits already enforced at the DTO
        // level (CreateMusicProjectRequest, UpdateMusicProjectRequest, ForkProjectRequest,
        // CreateCommentRequest, UpdateProfileRequest, CreateProjectVersionRequest) - without
        // a matching column constraint, the DB column is unbounded text and anything bypassing
        // model validation (a direct EF write, a future endpoint) could write unbounded text.
        builder.Entity<MusicProject>()
            .Property(p => p.Title)
            .HasMaxLength(150);

        builder.Entity<MusicProject>()
            .Property(p => p.Description)
            .HasMaxLength(5000);

        builder.Entity<MusicProject>()
            .Property(p => p.Genre)
            .HasMaxLength(50);

        builder.Entity<MusicProject>()
            .Property(p => p.OriginalAuthorDisplayName)
            .HasMaxLength(100);

        builder.Entity<ProjectComment>()
            .Property(c => c.Content)
            .HasMaxLength(2000);

        builder.Entity<ApplicationUser>()
            .Property(u => u.DisplayName)
            .HasMaxLength(100);

        builder.Entity<ApplicationUser>()
            .Property(u => u.Bio)
            .HasMaxLength(1000);

        builder.Entity<ProjectVersion>()
            .Property(v => v.Title)
            .HasMaxLength(150);

        builder.Entity<ProjectVersion>()
            .Property(v => v.Notes)
            .HasMaxLength(1000);

        builder.Entity<ProjectAsset>()
            .Property(a => a.Notes)
            .HasMaxLength(500);
    }
}
