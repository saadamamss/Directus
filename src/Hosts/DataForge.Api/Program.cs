using Asp.Versioning;
using DataForge;
using DataForge.Api.Configuration;
using DataForge.Common.Filters;
using DataForge.Common.Middleware;
using DataForge.Data;
using DataForge.DataModel;
using DataForge.DataModel.Contracts;
using DataForge.Help;
using DataForge.Identity;
using DataForge.Items;
using DataForge.SharedKernel;
using DataForge.Storage;
using DataForge.Storage.Contracts;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using Serilog;
using System.Text;
using System.Threading.RateLimiting;

Log.Logger = new LoggerConfiguration()
    .WriteTo.Console()
    .WriteTo.File("logs/app.log", rollingInterval: RollingInterval.Day)
    .CreateLogger();

var builder = WebApplication.CreateBuilder(args);
builder.Host.UseSerilog();

// ── Strongly-Typed Config ──────────────────────────────────────
// Identity-room-owned settings
builder.Services.Configure<AppSettings>(builder.Configuration.GetSection("App"));
builder.Services.Configure<JwtSettings>(builder.Configuration.GetSection("JwtSettings"));
builder.Services.Configure<MailSettings>(builder.Configuration.GetSection("MailSettings"));
// Host-level settings
builder.Services.Configure<CorsSettings>(builder.Configuration.GetSection("CorsSettings"));
builder.Services.Configure<RateLimitingSettings>(builder.Configuration.GetSection("RateLimiting"));

// ── Rate Limiting ──────────────────────────────────────────────
var rateLimitSettings = builder.Configuration.GetSection("RateLimiting").Get<RateLimitingSettings>()!;

builder.Services.AddRateLimiter(options =>
{
    options.AddFixedWindowLimiter("global", o =>
    {
        o.PermitLimit = rateLimitSettings.PermitLimit;
        o.Window = TimeSpan.FromMinutes(rateLimitSettings.WindowMinutes);
        o.QueueProcessingOrder = QueueProcessingOrder.OldestFirst;
        o.QueueLimit = 0;
    });

    options.AddFixedWindowLimiter("login", o =>
    {
        o.PermitLimit = 5;
        o.Window = TimeSpan.FromMinutes(1);
        o.QueueProcessingOrder = QueueProcessingOrder.OldestFirst;
        o.QueueLimit = 0;
    });

    options.OnRejected = async (context, token) =>
    {
        context.HttpContext.Response.StatusCode = 429;
        context.HttpContext.Response.ContentType = "application/json";
        await context.HttpContext.Response.WriteAsJsonAsync(new
        {
            success = false,
            message = "Too many requests. Please try again later.",
            code = "TOO_MANY_REQUESTS",
            data = (object?)null
        }, token);
    };
});

// ── CORS ───────────────────────────────────────────────────────
var corsSettings = builder.Configuration.GetSection("CorsSettings").Get<CorsSettings>()!;
builder.Services.AddCors(options =>
{
    options.AddPolicy("AllowFrontend", policy =>
    {
        policy.WithOrigins(corsSettings.GetOrigins())
              .AllowAnyHeader()
              .AllowAnyMethod()
              .AllowCredentials();
    });
});

// ── Database ───────────────────────────────────────────────────
var connectionString = builder.Configuration.GetConnectionString("DefaultConnection");

// Transitional: legacy context owns meta tables until the DataModel room (P5).
builder.Services.AddDbContext<AppDbContext>(options =>
    options.UseNpgsql(connectionString));

// Identity room context — dedicated history table (room wall for migrations).
builder.Services.AddDbContext<IdentityDbContext>(options =>
    options.UseNpgsql(connectionString, x => x.MigrationsHistoryTable(IdentityDbContext.HistoryTable)));

// Storage room context — dedicated history table (room wall for migrations).
builder.Services.AddDbContext<StorageDbContext>(options =>
    options.UseNpgsql(connectionString, x => x.MigrationsHistoryTable(StorageDbContext.HistoryTable)));

// DataModel room context — dedicated history table (room wall for migrations).
builder.Services.AddDbContext<DataModelDbContext>(options =>
    options.UseNpgsql(connectionString, x => x.MigrationsHistoryTable(DataModelDbContext.HistoryTable)));

// ── Identity (room) ────────────────────────────────────────────
builder.Services.AddIdentity<User, IdentityRole>(options =>
{
    options.Password.RequiredLength = 8;
    options.Password.RequireNonAlphanumeric = false;
    options.Password.RequireUppercase = true;
    options.Password.RequireLowercase = true;
    options.Password.RequireDigit = true;
    options.User.RequireUniqueEmail = true;
    options.SignIn.RequireConfirmedEmail = false;
})
.AddEntityFrameworkStores<IdentityDbContext>()
.AddDefaultTokenProviders();

// ── JWT Authentication ─────────────────────────────────────────
var jwtSettings = builder.Configuration.GetSection("JwtSettings").Get<JwtSettings>()!;
builder.Services.AddAuthentication(options =>
{
    options.DefaultAuthenticateScheme = JwtBearerDefaults.AuthenticationScheme;
    options.DefaultChallengeScheme = JwtBearerDefaults.AuthenticationScheme;
})
.AddJwtBearer(options =>
{
    options.TokenValidationParameters = new TokenValidationParameters
    {
        ValidateIssuer = true,
        ValidateAudience = true,
        ValidateLifetime = true,
        ValidateIssuerSigningKey = true,
        ValidIssuer = jwtSettings.Issuer,
        ValidAudience = jwtSettings.Audience,
        IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtSettings.Secret))
    };

    options.Events = new JwtBearerEvents
    {
        OnChallenge = async context =>
        {
            context.HandleResponse();
            context.Response.StatusCode = 401;
            context.Response.ContentType = "application/json";
            await context.Response.WriteAsJsonAsync(new
            {
                success = false,
                message = "Unauthorized. Please login first.",
                code = "UNAUTHORIZED",
                data = (object?)null
            });
        },
        OnForbidden = async context =>
        {
            context.Response.StatusCode = 403;
            context.Response.ContentType = "application/json";
            await context.Response.WriteAsJsonAsync(new
            {
                success = false,
                message = "You do not have permission to access this resource.",
                code = "FORBIDDEN",
                data = (object?)null
            });
        }
    };
});

// ── Identity room services ─────────────────────────────────────
builder.Services.AddScoped<AuthService>();
builder.Services.AddScoped<UsersService>();
builder.Services.AddScoped<MailService>();

// ── Storage room services ──────────────────────────────────────
builder.Services.AddScoped<UploadService>();
builder.Services.AddScoped<FoldersService>();

// ── DataModel room services ────────────────────────────────────
builder.Services.AddSingleton<IdentifierSanitizerService>();
builder.Services.AddScoped<DdlService>();
builder.Services.AddScoped<QueryBuilderService>();
builder.Services.AddScoped<IDynamicTableStore, QueryBuilderService>(); // wall door: dynamic tables
builder.Services.AddScoped<IDataModelReader, DataModelReader>();       // wall door: meta reads
builder.Services.AddScoped<CollectionService>();
builder.Services.AddScoped<FieldsService>();
builder.Services.AddScoped<RelationsService>();

// ── Storage room contracts ─────────────────────────────────────
builder.Services.AddScoped<IFileUrlBuilder, FileUrlBuilder>();         // wall door: file URLs

// ── Items room services ────────────────────────────────────────
builder.Services.AddScoped<ItemsService>();

// ── Transitional legacy services (moved room by room) ──────────
builder.Services.AddScoped<HelpService>();

// ── Controllers (from legacy + moved rooms) ────────────────────
builder.Services.AddControllers(options =>
{
    options.Filters.Add<GlobalExceptionFilter>();
})
.AddApplicationPart(typeof(LegacyHost).Assembly)      // transitional modules
.AddApplicationPart(typeof(IdentityModule).Assembly)  // moved rooms
.AddApplicationPart(typeof(StorageModule).Assembly)   // moved rooms
.AddApplicationPart(typeof(DataModelModule).Assembly) // moved rooms
.AddApplicationPart(typeof(ItemsModule).Assembly);    // moved rooms

// ── API Versioning ─────────────────────────────────────────────
builder.Services.AddApiVersioning(options =>
{
    options.DefaultApiVersion = new ApiVersion(1, 0);
    options.AssumeDefaultVersionWhenUnspecified = true;
});

// ── Swagger (Dev only) ─────────────────────────────────────────
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();

// ── HTTP Context ───────────────────────────────────────────────
builder.Services.AddHttpContextAccessor();

// ── Transitional wwwroot resolution ────────────────────────────
// Uploads live in the legacy project's wwwroot until Storage owns serving (P4/P7).
var wwwRoot = FindWwwRoot(builder.Environment.ContentRootPath);
if (wwwRoot is not null)
    builder.Environment.WebRootPath = wwwRoot;

static string? FindWwwRoot(string start)
{
    var dir = new DirectoryInfo(start);
    while (dir is not null)
    {
        var candidate = Path.Combine(dir.FullName, "wwwroot");
        if (Directory.Exists(candidate))
            return candidate;
        dir = dir.Parent;
    }
    return null;
}

var app = builder.Build();

// ── Pipeline ───────────────────────────────────────────────────
if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}

app.UseCors("AllowFrontend");
app.UseRateLimiter();
app.UseStaticFiles();
app.Use(async (context, next) =>
{
    context.Response.Headers.Append("X-Content-Type-Options", "nosniff");
    context.Response.Headers.Append("X-Frame-Options", "DENY");
    context.Response.Headers.Append("X-XSS-Protection", "1; mode=block");
    context.Response.Headers.Append("Referrer-Policy", "strict-origin-when-cross-origin");
    await next();
});

app.UseLoggingMiddleware();
app.UseCookieToHeaderMiddleware();
app.UseAuthentication();
app.UseAuthorization();
app.MapControllers();

// ── Startup: migrate + seed ────────────────────────────────────
using (var scope = app.Services.CreateScope())
{
    var sp = scope.ServiceProvider;

    // 1. Legacy context owns meta tables until the DataModel room (P5).
    var legacyDb = sp.GetRequiredService<AppDbContext>();
    await legacyDb.Database.MigrateAsync();

    // 2. Identity room context — baselined on existing DBs (migration risk #1).
    var identityDb = sp.GetRequiredService<IdentityDbContext>();
    await MigrationBaseline.EnsureAsync(
        identityDb,
        IdentityDbContext.HistoryTable,
        ["20261111015832_InitialIdentity"],
        probeTable: "users");

    // 3. Storage room context — baselined on existing DBs (migration risk #1).
    var storageDb = sp.GetRequiredService<StorageDbContext>();
    await MigrationBaseline.EnsureAsync(
        storageDb,
        StorageDbContext.HistoryTable,
        ["20261111020933_InitialStorage"],
        probeTable: "file_metas");

    // 4. DataModel room context — baselined on existing DBs (migration risk #1).
    var dataModelDb = sp.GetRequiredService<DataModelDbContext>();
    await MigrationBaseline.EnsureAsync(
        dataModelDb,
        DataModelDbContext.HistoryTable,
        ["20261111021911_InitialDataModel"],
        probeTable: "collection_metas");

    // 5. Seed roles + admin user (Identity room).
    await IdentitySeeder.SeedAsync(sp);
}

app.Run();
