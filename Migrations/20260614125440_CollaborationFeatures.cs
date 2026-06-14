using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace daamtavre.api.Migrations
{
    /// <inheritdoc />
    public partial class CollaborationFeatures : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "ParentCommentId",
                table: "ProjectComments",
                type: "int",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "ProjectVersionId",
                table: "ProjectAssets",
                type: "int",
                nullable: true);

            migrationBuilder.CreateTable(
                name: "ProjectVersions",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    ProjectId = table.Column<int>(type: "int", nullable: false),
                    VersionNumber = table.Column<int>(type: "int", nullable: false),
                    Title = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    Notes = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    CreatedById = table.Column<string>(type: "nvarchar(450)", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ProjectVersions", x => x.Id);
                    table.ForeignKey(
                        name: "FK_ProjectVersions_AspNetUsers_CreatedById",
                        column: x => x.CreatedById,
                        principalTable: "AspNetUsers",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_ProjectVersions_MusicProjects_ProjectId",
                        column: x => x.ProjectId,
                        principalTable: "MusicProjects",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_ProjectComments_ParentCommentId",
                table: "ProjectComments",
                column: "ParentCommentId");

            migrationBuilder.CreateIndex(
                name: "IX_ProjectAssets_ProjectVersionId",
                table: "ProjectAssets",
                column: "ProjectVersionId");

            migrationBuilder.CreateIndex(
                name: "IX_ProjectVersions_CreatedById",
                table: "ProjectVersions",
                column: "CreatedById");

            migrationBuilder.CreateIndex(
                name: "IX_ProjectVersions_ProjectId",
                table: "ProjectVersions",
                column: "ProjectId");

            migrationBuilder.AddForeignKey(
                name: "FK_ProjectAssets_ProjectVersions_ProjectVersionId",
                table: "ProjectAssets",
                column: "ProjectVersionId",
                principalTable: "ProjectVersions",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_ProjectComments_ProjectComments_ParentCommentId",
                table: "ProjectComments",
                column: "ParentCommentId",
                principalTable: "ProjectComments",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_ProjectAssets_ProjectVersions_ProjectVersionId",
                table: "ProjectAssets");

            migrationBuilder.DropForeignKey(
                name: "FK_ProjectComments_ProjectComments_ParentCommentId",
                table: "ProjectComments");

            migrationBuilder.DropTable(
                name: "ProjectVersions");

            migrationBuilder.DropIndex(
                name: "IX_ProjectComments_ParentCommentId",
                table: "ProjectComments");

            migrationBuilder.DropIndex(
                name: "IX_ProjectAssets_ProjectVersionId",
                table: "ProjectAssets");

            migrationBuilder.DropColumn(
                name: "ParentCommentId",
                table: "ProjectComments");

            migrationBuilder.DropColumn(
                name: "ProjectVersionId",
                table: "ProjectAssets");
        }
    }
}
