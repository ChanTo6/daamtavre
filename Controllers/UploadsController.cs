using daamtavre.api.Data;
using daamtavre.api.DTOs.Common;
using daamtavre.api.DTOs.Projects;
using daamtavre.api.Extensions;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace daamtavre.api.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class UploadsController : ControllerBase
{
    private readonly ApplicationDbContext _context;

    public UploadsController(ApplicationDbContext context)
    {
        _context = context;
    }

    private string CurrentUserId => User.GetUserId();

    [HttpGet("mine")]
    public async Task<ActionResult<PagedResult<MyUploadDto>>> GetMyUploads(
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 12)
    {
        var query = _context.ProjectAssets
            .Include(a => a.Project)
            .Where(a => a.UploadedById == CurrentUserId)
            .OrderByDescending(a => a.UploadedAt);

        var projected = query.Select(a => new MyUploadDto
        {
            Id = a.Id,
            ProjectId = a.ProjectId,
            ProjectTitle = a.Project!.Title,
            AssetType = a.AssetType,
            FileName = a.FileName,
            FileSizeBytes = a.FileSizeBytes,
            UploadStatus = a.UploadStatus,
            RejectionReason = a.RejectionReason,
            UploadedAt = a.UploadedAt
        });

        return Ok(await projected.ToPagedResultAsync(page, pageSize));
    }
}
