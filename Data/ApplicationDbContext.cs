using daamtavre.api.Models;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;

namespace daamtavre.api.Data;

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

        // CommunityController.GetTrending runs correlated COUNT subqueries against these three
        // tables filtered by the FK plus a CreatedAt >= cutoff predicate - a bare FK index
        // (already there from the relationship) can satisfy the equality half but still has to
        // scan every row for that FK to apply the date filter. Composite indexes let SQL Server
        // seek directly to the matching window instead.
        builder.Entity<ProjectRating>()
            .HasIndex(r => new { r.ProjectId, r.CreatedAt });

        builder.Entity<ProjectComment>()
            .HasIndex(c => new { c.ProjectId, c.CreatedAt });

        builder.Entity<MusicProject>()
            .HasIndex(p => new { p.ParentProjectId, p.CreatedAt });

        // These mirror the [MaxLength]/[StringLength] limits already enforced at the DTO
        // level (CreateMusicProjectRequest, UpdateMusicProjectRequest, ForkProjectRequest,
        // CreateCommentRequest, UpdateProfileRequest, CreateProjectVersionRequest) - without
        // a matching column constraint, the DB column is nvarchar(max) and anything bypassing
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
