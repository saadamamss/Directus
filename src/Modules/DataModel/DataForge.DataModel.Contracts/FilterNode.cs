namespace DataForge.DataModel.Contracts;

/// <summary>
/// Declarative filter tree produced by the Items room (parsed from ?filter=...)
/// and compiled to parameterized SQL by the DataModel room's FilterSqlGenerator.
/// Immutable records — no EF or SQL types cross this wall.
/// </summary>
public abstract record FilterNode;

/// <summary>A condition on a column of the current table (e.g. title _eq "Hello").</summary>
public sealed record FieldFilter(string Field, string Operator, object? Value) : FilterNode;

/// <summary>All children must match.</summary>
public sealed record AndFilter(IReadOnlyList<FilterNode> Children) : FilterNode;

/// <summary>Any child must match.</summary>
public sealed record OrFilter(IReadOnlyList<FilterNode> Children) : FilterNode;

/// <summary>
/// Traversal through a relation field on the current table.
/// Operator is "_some" (EXISTS) or "_none" (NOT EXISTS).
/// </summary>
public sealed record RelationFilter(string Relation, string Operator, FilterNode Inner) : FilterNode;

/// <summary>Compares the count of related rows (e.g. categories._count._gte = 2).</summary>
public sealed record RelationCountFilter(string Relation, string Operator, long Value) : FilterNode;
