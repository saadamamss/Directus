namespace DataForge.Api.Configuration;

/// <summary>Host-level CORS settings (not owned by any room).</summary>
public class CorsSettings
{
    public string AllowedOrigins { get; set; } = string.Empty;

    public string[] GetOrigins() =>
        AllowedOrigins.Split(',', StringSplitOptions.RemoveEmptyEntries);
}

/// <summary>Host-level rate limiting settings.</summary>
public class RateLimitingSettings
{
    public int PermitLimit { get; set; } = 100;
    public int WindowMinutes { get; set; } = 1;
}
