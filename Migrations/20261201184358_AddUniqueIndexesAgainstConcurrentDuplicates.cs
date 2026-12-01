using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace daamtavre.api.Migrations
{
    /// <inheritdoc />
    public partial class AddUniqueIndexesAgainstConcurrentDuplicates : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_ProjectVersions_ProjectId",
                table: "ProjectVersions");

            migrationBuilder.DropIndex(
                name: "IX_ContentReports_ReporterId",
                table: "ContentReports");

            migrationBuilder.CreateIndex(
                name: "IX_ProjectVersions_ProjectId_VersionNumber",
                table: "ProjectVersions",
                columns: new[] { "ProjectId", "VersionNumber" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_ContentReports_ReporterId_TargetType_TargetId",
                table: "ContentReports",
                columns: new[] { "ReporterId", "TargetType", "TargetId" },
                unique: true,
                filter: "[Status] = 0");

            migrationBuilder.CreateIndex(
                name: "IX_CollaborationRequests_ProjectId_RequesterId",
                table: "CollaborationRequests",
                columns: new[] { "ProjectId", "RequesterId" },
                unique: true,
                filter: "[Status] = 0");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_ProjectVersions_ProjectId_VersionNumber",
                table: "ProjectVersions");

            migrationBuilder.DropIndex(
                name: "IX_ContentReports_ReporterId_TargetType_TargetId",
                table: "ContentReports");

            migrationBuilder.DropIndex(
                name: "IX_CollaborationRequests_ProjectId_RequesterId",
                table: "CollaborationRequests");

            migrationBuilder.CreateIndex(
                name: "IX_ProjectVersions_ProjectId",
                table: "ProjectVersions",
                column: "ProjectId");

            migrationBuilder.CreateIndex(
                name: "IX_ContentReports_ReporterId",
                table: "ContentReports",
                column: "ReporterId");
        }
    }
}
