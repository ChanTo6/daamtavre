using daamtavre.api.Data;
using daamtavre.api.Models;
using daamtavre.api.Models.Enums;
using daamtavre.api.Services;
using Microsoft.EntityFrameworkCore;

namespace daamtavre.api.Tests;

/// <summary>ProjectAccessService is the sole gate deciding whether a given user can view or
/// modify a project - any regression here is a direct IDOR (e.g. a draft project becoming
/// visible to strangers, or a non-collaborator being treated as a contributor). Each test
/// uses its own InMemory database instance so they can run in parallel without interfering.</summary>
public class ProjectAccessServiceTests
{
    private static ApplicationDbContext NewContext()
    {
        var options = new DbContextOptionsBuilder<ApplicationDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;
        return new ApplicationDbContext(options);
    }

    private static MusicProject NewProject(bool isPublished, string ownerId = "owner-1") => new()
    {
        Id = 1,
        Title = "Test Project",
        OwnerId = ownerId,
        IsPublished = isPublished,
    };

    [Fact]
    public async Task CanViewAsync_PublishedProject_IsVisibleToAnonymousUser()
    {
        using var context = NewContext();
        var service = new ProjectAccessService(context);
        var project = NewProject(isPublished: true);

        var result = await service.CanViewAsync(project, userId: null);

        Assert.True(result);
    }

    [Fact]
    public async Task CanViewAsync_UnpublishedProject_IsHiddenFromAnonymousUser()
    {
        using var context = NewContext();
        var service = new ProjectAccessService(context);
        var project = NewProject(isPublished: false);

        var result = await service.CanViewAsync(project, userId: null);

        Assert.False(result);
    }

    [Fact]
    public async Task CanViewAsync_UnpublishedProject_IsHiddenFromUnrelatedUser()
    {
        using var context = NewContext();
        var service = new ProjectAccessService(context);
        var project = NewProject(isPublished: false, ownerId: "owner-1");

        var result = await service.CanViewAsync(project, userId: "stranger-99");

        Assert.False(result);
    }

    [Fact]
    public async Task CanViewAsync_UnpublishedProject_IsVisibleToOwner()
    {
        using var context = NewContext();
        var service = new ProjectAccessService(context);
        var project = NewProject(isPublished: false, ownerId: "owner-1");

        var result = await service.CanViewAsync(project, userId: "owner-1");

        Assert.True(result);
    }

    [Fact]
    public async Task CanViewAsync_UnpublishedProject_IsVisibleToAcceptedCollaborator()
    {
        using var context = NewContext();
        var project = NewProject(isPublished: false, ownerId: "owner-1");
        context.MusicProjects.Add(project);
        context.CollaborationRequests.Add(new CollaborationRequest
        {
            ProjectId = project.Id,
            RequesterId = "collaborator-1",
            Status = CollaborationStatus.Accepted,
        });
        await context.SaveChangesAsync();

        var service = new ProjectAccessService(context);
        var result = await service.CanViewAsync(project, userId: "collaborator-1");

        Assert.True(result);
    }

    [Fact]
    public async Task CanViewAsync_UnpublishedProject_IsHiddenFromPendingCollaborator()
    {
        using var context = NewContext();
        var project = NewProject(isPublished: false, ownerId: "owner-1");
        context.MusicProjects.Add(project);
        context.CollaborationRequests.Add(new CollaborationRequest
        {
            ProjectId = project.Id,
            RequesterId = "pending-1",
            Status = CollaborationStatus.Pending,
        });
        await context.SaveChangesAsync();

        var service = new ProjectAccessService(context);
        var result = await service.CanViewAsync(project, userId: "pending-1");

        Assert.False(result);
    }

    [Fact]
    public async Task IsContributorAsync_Owner_ReturnsTrue()
    {
        using var context = NewContext();
        var service = new ProjectAccessService(context);
        var project = NewProject(isPublished: true, ownerId: "owner-1");

        var result = await service.IsContributorAsync(project, "owner-1");

        Assert.True(result);
    }

    [Fact]
    public async Task IsContributorAsync_UnrelatedUser_ReturnsFalse()
    {
        using var context = NewContext();
        var service = new ProjectAccessService(context);
        var project = NewProject(isPublished: true, ownerId: "owner-1");

        var result = await service.IsContributorAsync(project, "stranger-99");

        Assert.False(result);
    }

    [Fact]
    public async Task IsContributorAsync_AcceptedCollaboratorOnDifferentProject_ReturnsFalse()
    {
        using var context = NewContext();
        var project = NewProject(isPublished: true, ownerId: "owner-1");
        context.MusicProjects.Add(project);
        context.CollaborationRequests.Add(new CollaborationRequest
        {
            ProjectId = 999, // a different project
            RequesterId = "collaborator-1",
            Status = CollaborationStatus.Accepted,
        });
        await context.SaveChangesAsync();

        var service = new ProjectAccessService(context);
        var result = await service.IsContributorAsync(project, "collaborator-1");

        Assert.False(result);
    }
}
