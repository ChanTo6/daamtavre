using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace daasrule.api.Migrations
{
    /// <inheritdoc />
    public partial class AddAgeConfirmedAt : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<DateTime>(
                name: "AgeConfirmedAt",
                table: "AspNetUsers",
                type: "timestamp with time zone",
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "AgeConfirmedAt",
                table: "AspNetUsers");
        }
    }
}
