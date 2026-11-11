namespace DataForge.Storage.Contracts;

/// <summary>
/// Builds public URLs for stored files. Implemented by the Storage room
/// (FileUrlBuilder); consumers must not reference the Storage implementation.
/// </summary>
public interface IFileUrlBuilder
{
    /// <summary>Public URL for a file identified by its on-disk filename.</summary>
    string BuildUrl(string filenameDisk);
}
