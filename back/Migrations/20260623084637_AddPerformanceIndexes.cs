using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace daamtavre.api.Migrations
{
    /// <inheritdoc />
    public partial class AddPerformanceIndexes : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_CollaborationRequests_ProjectId",
                table: "CollaborationRequests");

            migrationBuilder.DropIndex(
                name: "IX_CollaborationRequests_RequesterId",
                table: "CollaborationRequests");

            migrationBuilder.CreateIndex(
                name: "IX_ProjectComments_CreatedAt",
                table: "ProjectComments",
                column: "CreatedAt");

            migrationBuilder.CreateIndex(
                name: "IX_ProjectAssets_UploadStatus",
                table: "ProjectAssets",
                column: "UploadStatus");

            migrationBuilder.CreateIndex(
                name: "IX_MusicProjects_IsPublished_AverageRating",
                table: "MusicProjects",
                columns: new[] { "IsPublished", "AverageRating" });

            migrationBuilder.CreateIndex(
                name: "IX_MusicProjects_IsPublished_CreatedAt",
                table: "MusicProjects",
                columns: new[] { "IsPublished", "CreatedAt" });

            migrationBuilder.CreateIndex(
                name: "IX_CollaborationRequests_ProjectId_Status",
                table: "CollaborationRequests",
                columns: new[] { "ProjectId", "Status" });

            migrationBuilder.CreateIndex(
                name: "IX_CollaborationRequests_RequesterId_Status",
                table: "CollaborationRequests",
                columns: new[] { "RequesterId", "Status" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_ProjectComments_CreatedAt",
                table: "ProjectComments");

            migrationBuilder.DropIndex(
                name: "IX_ProjectAssets_UploadStatus",
                table: "ProjectAssets");

            migrationBuilder.DropIndex(
                name: "IX_MusicProjects_IsPublished_AverageRating",
                table: "MusicProjects");

            migrationBuilder.DropIndex(
                name: "IX_MusicProjects_IsPublished_CreatedAt",
                table: "MusicProjects");

            migrationBuilder.DropIndex(
                name: "IX_CollaborationRequests_ProjectId_Status",
                table: "CollaborationRequests");

            migrationBuilder.DropIndex(
                name: "IX_CollaborationRequests_RequesterId_Status",
                table: "CollaborationRequests");

            migrationBuilder.CreateIndex(
                name: "IX_CollaborationRequests_ProjectId",
                table: "CollaborationRequests",
                column: "ProjectId");

            migrationBuilder.CreateIndex(
                name: "IX_CollaborationRequests_RequesterId",
                table: "CollaborationRequests",
                column: "RequesterId");
        }
    }
}
