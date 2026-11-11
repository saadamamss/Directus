// Composition root — populated phase by phase (see tasks/modular-monolith-migration.md).
// P1 skeleton: minimal host so the solution compiles; legacy project remains runnable.
var builder = WebApplication.CreateBuilder(args);
var app = builder.Build();

app.MapGet("/health", () => Results.Ok(new { status = "skeleton" }));

app.Run();
