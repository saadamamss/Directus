namespace DataForge.Api.Configuration;

/// <summary>
/// Fails fast when a required secret is still a placeholder outside Development/Testing.
/// Local development supplies values through <c>dotnet user-secrets</c>; deployments supply
/// them through environment variables (<c>JwtSettings__Secret</c>, <c>MailSettings__Password</c>,
/// <c>ApiKey</c>). Development and Testing only warn so offline dev and the test suite can boot
/// without mail credentials.
/// </summary>
public static class StartupSecretsValidator
{
    private static readonly string[] RequiredKeys =
    [
        "JwtSettings:Secret",
        "MailSettings:Password",
        "ApiKey"
    ];

    public static void Validate(IConfiguration configuration, IHostEnvironment environment, ILogger logger)
    {
        if (environment.IsDevelopment() || environment.IsEnvironment("Testing"))
        {
            if (IsUnset(configuration["MailSettings:Password"]))
                logger.LogWarning(
                    "MailSettings:Password is not configured; password-reset and verification mail will not send.");

            foreach (var key in RequiredKeys.Where(key => key != "MailSettings:Password" && IsUnset(configuration[key])))
                logger.LogWarning("{SecretKey} is not configured; the app may fail when it is used.", key);

            return;
        }

        var missing = RequiredKeys.Where(key => IsUnset(configuration[key])).ToArray();
        if (missing.Length > 0)
        {
            throw new InvalidOperationException(
                $"Missing required secret(s): {string.Join(", ", missing)}. " +
                "Set them as environment variables (JwtSettings__Secret, MailSettings__Password, ApiKey) " +
                "or with 'dotnet user-secrets'. See backend/README.md → Secrets.");
        }
    }

    private static bool IsUnset(string? value) =>
        string.IsNullOrWhiteSpace(value) || value.TrimStart().StartsWith('<');
}
