using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace daamtavre.api.Migrations
{
    /// <inheritdoc />
    public partial class OpenProjectsSystem : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "DerivationType",
                table: "MusicProjects",
                type: "int",
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "IsOpenForRemix",
                table: "MusicProjects",
                type: "bit",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<string>(
                name: "OriginalAuthorDisplayName",
                table: "MusicProjects",
                type: "nvarchar(max)",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "OriginalAuthorId",
                table: "MusicProjects",
                type: "nvarchar(max)",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "OriginalProjectId",
                table: "MusicProjects",
                type: "int",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "ParentProjectId",
                table: "MusicProjects",
                type: "int",
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_MusicProjects_ParentProjectId",
                table: "MusicProjects",
                column: "ParentProjectId");

            migrationBuilder.AddForeignKey(
                name: "FK_MusicProjects_MusicProjects_ParentProjectId",
                table: "MusicProjects",
                column: "ParentProjectId",
                principalTable: "MusicProjects",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_MusicProjects_MusicProjects_ParentProjectId",
                table: "MusicProjects");

            migrationBuilder.DropIndex(
                name: "IX_MusicProjects_ParentProjectId",
                table: "MusicProjects");

            migrationBuilder.DropColumn(
                name: "DerivationType",
                table: "MusicProjects");

            migrationBuilder.DropColumn(
                name: "IsOpenForRemix",
                table: "MusicProjects");

            migrationBuilder.DropColumn(
                name: "OriginalAuthorDisplayName",
                table: "MusicProjects");

            migrationBuilder.DropColumn(
                name: "OriginalAuthorId",
                table: "MusicProjects");

            migrationBuilder.DropColumn(
                name: "OriginalProjectId",
                table: "MusicProjects");

            migrationBuilder.DropColumn(
                name: "ParentProjectId",
                table: "MusicProjects");
        }
    }
}
