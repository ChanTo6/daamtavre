using daamtavre.api.Constants;
using Microsoft.EntityFrameworkCore;

namespace daamtavre.api.DTOs.Common;

public class PagedResult<T>
{
    public List<T> Items { get; set; } = new();
    public int TotalCount { get; set; }
    public int Page { get; set; }
    public int PageSize { get; set; }

    public static PagedResult<T> Create(List<T> items, int totalCount, int page, int pageSize) => new()
    {
        Items = items,
        TotalCount = totalCount,
        Page = page,
        PageSize = pageSize
    };
}

public static class PagingExtensions
{
    /// <summary>Clamps page/pageSize to the same bounds every paginated endpoint previously
    /// applied inline (page >= 1, pageSize in [MinPageSize, MaxPageSize]).</summary>
    public static (int Page, int PageSize) ClampPaging(int page, int pageSize)
    {
        page = Math.Max(page, 1);
        pageSize = Math.Clamp(pageSize, PagingDefaults.MinPageSize, PagingDefaults.MaxPageSize);
        return (page, pageSize);
    }

    /// <summary>Applies the standard Count/Skip/Take pattern (with the standard clamping) to an
    /// IQueryable and wraps the result in a PagedResult, preserving each call site's existing
    /// behavior exactly.</summary>
    public static async Task<PagedResult<T>> ToPagedResultAsync<T>(this IQueryable<T> query, int page, int pageSize)
    {
        (page, pageSize) = ClampPaging(page, pageSize);

        var totalCount = await query.CountAsync();
        var items = await query
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync();

        return PagedResult<T>.Create(items, totalCount, page, pageSize);
    }
}
