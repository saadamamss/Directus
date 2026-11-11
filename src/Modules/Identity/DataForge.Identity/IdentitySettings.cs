namespace DataForge.Identity;

/// <summary>App-level settings used by the Identity room (frontend URL for links).</summary>
public class AppSettings
{
    public string FrontendUrl { get; set; } = string.Empty;
}

/// <summary>JWT issuance settings used by the Identity room.</summary>
public class JwtSettings
{
    public string Secret { get; set; } = string.Empty;
    public string Issuer { get; set; } = string.Empty;
    public string Audience { get; set; } = string.Empty;
    public int AccessTokenExpiryMinutes { get; set; } = 15;
    public int RefreshTokenExpiryDays { get; set; } = 7;
}

/// <summary>SMTP settings used by the Identity room's MailService.</summary>
public class MailSettings
{
    public string Host { get; set; } = string.Empty;
    public int Port { get; set; } = 587;
    public string User { get; set; } = string.Empty;
    public string Password { get; set; } = string.Empty;
    public string From { get; set; } = string.Empty;
}
