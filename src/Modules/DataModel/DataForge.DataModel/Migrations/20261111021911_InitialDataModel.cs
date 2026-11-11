using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace DataForge.DataModel.Migrations
{
    /// <inheritdoc />
    public partial class InitialDataModel : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "collection_metas",
                columns: table => new
                {
                    Id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    Name = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false),
                    TableName = table.Column<string>(type: "character varying(63)", maxLength: 63, nullable: false),
                    Singleton = table.Column<bool>(type: "boolean", nullable: false, defaultValue: false),
                    PrimaryKey = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false, defaultValue: "id"),
                    PkType = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false, defaultValue: "auto-increment"),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_collection_metas", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "relation_metas",
                columns: table => new
                {
                    Id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    many_collection = table.Column<string>(type: "character varying(63)", maxLength: 63, nullable: false),
                    many_field = table.Column<string>(type: "character varying(63)", maxLength: 63, nullable: false),
                    one_collection = table.Column<string>(type: "character varying(63)", maxLength: 63, nullable: false),
                    one_field = table.Column<string>(type: "character varying(63)", maxLength: 63, nullable: true),
                    on_delete = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false, defaultValue: "SET NULL"),
                    on_deselect = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_relation_metas", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "field_metas",
                columns: table => new
                {
                    Id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    CollectionId = table.Column<int>(type: "integer", nullable: false),
                    Name = table.Column<string>(type: "character varying(63)", maxLength: 63, nullable: false),
                    Label = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    Type = table.Column<string>(type: "text", nullable: false),
                    Required = table.Column<bool>(type: "boolean", nullable: false),
                    SortOrder = table.Column<int>(type: "integer", nullable: false),
                    Hidden = table.Column<bool>(type: "boolean", nullable: false),
                    Readonly = table.Column<bool>(type: "boolean", nullable: false),
                    Searchable = table.Column<bool>(type: "boolean", nullable: false),
                    Width = table.Column<string>(type: "character varying(10)", maxLength: 10, nullable: false, defaultValue: "full"),
                    Note = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true),
                    Interface = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: true),
                    Options = table.Column<string>(type: "text", nullable: true),
                    Special = table.Column<string>(type: "text", nullable: true),
                    DefaultValue = table.Column<string>(type: "character varying(255)", maxLength: 255, nullable: true),
                    MaxLength = table.Column<int>(type: "integer", nullable: true),
                    IsUnique = table.Column<bool>(type: "boolean", nullable: false, defaultValue: false),
                    IsIndexed = table.Column<bool>(type: "boolean", nullable: false, defaultValue: false),
                    IsSystem = table.Column<bool>(type: "boolean", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_field_metas", x => x.Id);
                    table.ForeignKey(
                        name: "FK_field_metas_collection_metas_CollectionId",
                        column: x => x.CollectionId,
                        principalTable: "collection_metas",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_collection_metas_Name",
                table: "collection_metas",
                column: "Name",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_collection_metas_TableName",
                table: "collection_metas",
                column: "TableName",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_field_metas_CollectionId",
                table: "field_metas",
                column: "CollectionId");

            migrationBuilder.CreateIndex(
                name: "IX_relation_metas_many_collection_many_field",
                table: "relation_metas",
                columns: new[] { "many_collection", "many_field" },
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "field_metas");

            migrationBuilder.DropTable(
                name: "relation_metas");

            migrationBuilder.DropTable(
                name: "collection_metas");
        }
    }
}
