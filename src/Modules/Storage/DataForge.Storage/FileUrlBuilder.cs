using DataForge.Storage.Contracts;

namespace DataForge.Storage;

/// <summary>
/// Storage room's implementation of IFileUrlBuilder — public URL format for
/// uploaded files. Single source of truth so URL shape changes stay in Storage.
/// </summary>
public class FileUrlBuilder : IFileUrlBuilder
{
    public string BuildUrl(string filenameDisk) => $"/uploads/images/{filenameDisk}";
}
