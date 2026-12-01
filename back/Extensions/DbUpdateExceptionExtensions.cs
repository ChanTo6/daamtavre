using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;

namespace daamtavre.api.Extensions;

public static class DbUpdateExceptionExtensions
{
    // SQL Server error 2601: duplicate key in a unique index; 2627: unique constraint violation.
    public static bool IsUniqueViolation(this DbUpdateException exception) =>
        exception.InnerException is SqlException { Number: 2601 or 2627 };
}
