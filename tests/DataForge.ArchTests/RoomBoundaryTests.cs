using System.Reflection;
using NetArchTest.Rules;
using Xunit;

namespace DataForge.ArchTests;

/// <summary>
/// The mechanized room wall (mirrors Nabd's RoomBoundaryTests pattern).
///
/// The rule at its strongest is ASSEMBLY-level: a room's implementation may
/// reference only its own assembly, the SharedKernel, and other rooms'
/// CONTRACTS assemblies. If the *assembly reference* doesn't exist, no code
/// inside the room could ever reach another room's implementation — the wall
/// is physical, not a convention.
/// </summary>
public sealed class RoomBoundaryTests
{
    private static readonly (Type Marker, string ContractsAssembly)[] Rooms =
    [
        (typeof(DataForge.Identity.IdentityModule), "DataForge.Identity.Contracts"),
        (typeof(DataForge.Storage.StorageModule), "DataForge.Storage.Contracts"),
        (typeof(DataForge.DataModel.DataModelModule), "DataForge.DataModel.Contracts"),
        (typeof(DataForge.Items.ItemsModule), "DataForge.Items.Contracts"),
    ];

    private const string SharedKernel = "DataForge.SharedKernel";
    private const string HostNamespace = "DataForge.Api";

    private static HashSet<string> AllowedReferences(Assembly impl)
    {
        var allowed = new HashSet<string>(StringComparer.OrdinalIgnoreCase) { SharedKernel };

        foreach (var (_, contracts) in Rooms)
            allowed.Add(contracts);

        allowed.Add(impl.GetName().Name!); // a room always owns itself
        return allowed;
    }

    [Fact]
    public void room_implementations_reference_only_contracts_and_shared_kernel()
    {
        var failures = new List<string>();

        foreach (var (marker, _) in Rooms)
        {
            var impl = marker.Assembly;
            var allowed = AllowedReferences(impl);

            // Only cross-room references are forbidden: any "DataForge.*" assembly
            // outside the allowed set. Third-party packages (Npgsql, Dapper, EF,
            // MailKit, ...) are NOT a room-to-room concern.
            var violations = impl.GetReferencedAssemblies()
                .Where(r => r.Name is { } name &&
                            !allowed.Contains(name) &&
                            name.StartsWith("DataForge.") &&
                            name != "DataForge.ArchTests")
                .Select(r => r.Name)
                .ToList();

            if (violations.Count > 0)
                failures.Add($"{impl.GetName().Name}: {string.Join(", ", violations)}");
        }

        Assert.True(failures.Count == 0,
            "Room boundary breaches — these room assemblies reference more than contracts + SharedKernel:\n"
            + string.Join("\n", failures));
    }

    [Fact]
    public void contracts_projects_reference_only_contracts_and_shared_kernel()
    {
        var failures = new List<string>();

        foreach (var (_, contractsName) in Rooms)
        {
            var contracts = Assembly.Load(contractsName);

            var violations = contracts.GetReferencedAssemblies()
                .Where(r => r.Name is { } name &&
                            name != contractsName &&
                            name != SharedKernel &&
                            !name.StartsWith("System") &&
                            !name.StartsWith("Microsoft") &&
                            !name.StartsWith("netstandard") &&
                            name != "mscorlib" &&
                            // A Contracts project may ask other rooms by their
                            // CONTRACTS; it must never reach a room IMPL.
                            !(name.StartsWith("DataForge.") && name.EndsWith(".Contracts")))
                .Select(r => r.Name)
                .ToList();

            if (violations.Count > 0)
                failures.Add($"{contractsName}: {string.Join(", ", violations)}");
        }

        Assert.True(failures.Count == 0,
            "Contracts reach into room implementations or other layers:\n" + string.Join("\n", failures));
    }

    [Fact]
    public void shared_kernel_references_no_forge_assemblies()
    {
        var violations = Assembly.Load(SharedKernel).GetReferencedAssemblies()
            .Where(r => r.Name is { } name && name.StartsWith("DataForge."))
            .Select(r => r.Name)
            .ToList();

        Assert.True(violations.Count == 0,
            $"SharedKernel must be referenced by all and reference none of the rooms: {string.Join(", ", violations)}");
    }

    /// <summary>
    /// NetArchTest type-level check: rooms never depend on the host
    /// (composition roots depend on rooms, never the reverse).
    /// </summary>
    [Fact]
    public void rooms_never_depend_on_the_host()
    {
        foreach (var (marker, _) in Rooms)
        {
            var result = Types.InAssembly(marker.Assembly)
                .ShouldNot()
                .HaveDependencyOnAny([HostNamespace])
                .GetResult();

            Assert.True(result.IsSuccessful,
                $"{marker.Namespace} depends on the host (upward dependency forbidden): " +
                string.Join(", ", result.FailingTypeNames ?? []));
        }
    }
}
