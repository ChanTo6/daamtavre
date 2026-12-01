using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace daamtavre.api.Migrations
{
    /// <inheritdoc />
    public partial class AddAssetUploadStatus : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "RejectionReason",
                table: "ProjectAssets",
                type: "nvarchar(max)",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "UploadStatus",
                table: "ProjectAssets",
                type: "int",
                nullable: false,
                defaultValue: 0);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "RejectionReason",
                table: "ProjectAssets");

            migrationBuilder.DropColumn(
                name: "UploadStatus",
                table: "ProjectAssets");
        }
    }
}
