# Filter Implementation Plan

> ✅ **COMPLETED 2026-12-10** — implemented as room-aligned `FilterParser` (Items) + `FilterSqlGenerator` (DataModel) over a `FilterNode` contract; verified live. See **Notes** at the bottom for the as-built record.

> **Status:** DONE · **Priority:** HIGH · **Area:** backend · **Created:** 2026-05 (relocated 2026-11-11)

## Overview

Implement Directus-style filter syntax for the Items API `?filter` query parameter. The filter system mirrors the Directus filter format — a JSON object with operators applied at the field level — converted to SQL WHERE clauses with proper parameterization.

```
GET /api/items/posts?filter[title][_eq]=Hello
GET /api/items/posts?filter[status][_in][]=published&filter[status][_in][]=draft
GET /api/items/posts?filter[author.name][_eq]=Alice
GET /api/items/posts?filter[images][file_metas_id][url][_eq]=photo.jpg
```

## Syntax

Filters are a nested JSON structure parsed from query string (dot-delimited keys with bracket notation). Two forms:

### Shorthand (single operator)
```
filter[field][_eq]=value
→ { "field": { "_eq": "value" } }
```

### Explicit JSON
```
filter={"field": {"_eq": "value"}}
```

### Operators

| Operator | SQL | Type | Notes |
|----------|-----|------|-------|
| `_eq` | `= @p` | scalar | |
| `_neq` | `!= @p` | scalar | |
| `_lt` | `< @p` | scalar | |
| `_lte` | `<= @p` | scalar | |
| `_gt` | `> @p` | scalar | |
| `_gte` | `>= @p` | scalar | |
| `_in` | `= ANY(@p)` | array | `_in[]=a&_in[]=b` |
| `_nin` | `!= ALL(@p)` | array | |
| `_null` | `IS NULL` | no-arg | value not used |
| `_nnull` | `IS NOT NULL` | no-arg | |
| `_contains` | `LIKE '%' || @p || '%'` | scalar | |
| `_ncontains` | `NOT LIKE '%' || @p || '%'` | scalar | |
| `_starts_with` | `LIKE @p || '%'` | scalar | |
| `_ends_with` | `LIKE '%' || @p` | scalar | |
| `_between` | `>= @p0 AND <= @p1` | array[2] | `_between[]=10&_between[]=20` |
| `_empty` | `= ''` | no-arg | |
| `_nempty` | `!= ''` | no-arg | |

### Logical operators (top-level)

| Operator | SQL |
|----------|-----|
| `_and` | `(A AND B AND ...)` |
| `_or` | `(A OR B OR ...)` |

### Relational operators

Operators applied inside a relation path modify how the subquery joins:

| Operator | Effect |
|----------|--------|
| `_some` | EXISTS (subquery) — at least one related row matches |
| `_none` | NOT EXISTS (subquery) — zero related rows match |

`_some` and `_none` wrap the filter clause. If neither is specified, `_some` is implied (default relational semantics).

### Count operator

Used as a virtual field:

```
filter[images][_count][_gt]=3
```

SQL:
```sql
(SELECT COUNT(*) FROM rel_table WHERE fk = main.id) > @p
```

## Architecture

```
Query string → FilterParser → FilterNode tree → SqlGenerator → (SQL, DapperParameters)
```

### FilterNode

```csharp
abstract record FilterNode;

// Leaf: field op value
record FieldFilter(string FieldName, string Operator, object? Value, string? CollectionName) : FilterNode;

// Logical combinators
record AndFilter(List<FilterNode> Children) : FilterNode;
record OrFilter(List<FilterNode> Children) : FilterNode;

// Relational wrapper
record RelationalFilter(
    string RelationPath,          // e.g., "images.file_metas_id"
    string RelationalOperator,    // "_some" | "_none" | null
    FilterNode Inner,             // the filter inside the relation
    string? CountOperator,        // "_eq", "_gt", etc. if _count
    object? CountValue            // value for count comparison
) : FilterNode;
```

### FilterParser

Parses the flat key-value pairs from query string into a `FilterNode` tree.

- Input: `Dictionary<string, StringValues>` from query string
- Handles both bracket and dot notation:
  - `filter[title][_eq]=Hello`
  - `filter.author._eq=Hello`
- Converts `"true"`/`"false"`/numeric strings to typed values
- Splits comma-separated values for `_in`/`_nin`/`_between`
- Recognizes relation paths (any segment that isn't a known operator)
- For relational paths, checks for `/_count` suffix → wraps in CountFilter

### SqlGenerator

Walks the `FilterNode` tree and produces SQL + Dapper parameters.

```csharp
class SqlGenerator(CollectionMeta collection, List<RelationMeta> relations, AppDbContext db)
{
    (string Sql, object Parameters) Generate(FilterNode node);
}
```

- Injects `Parameters` as `Dictionary<string, object?>` with `@p0, @p1, ...` naming
- Resolves relation paths:
  1. Look up FK columns via `RelationMetas`
  2. If M2M (junction table exists), generate subquery through junction:
     ```sql
     SELECT 1 FROM junction j
     JOIN related r ON j.fk = r.pk
     WHERE j.pk = main.pk AND (filter on r)
     ```
  3. If O2M, generate:
     ```sql
     SELECT 1 FROM related r WHERE r.fk = main.pk AND (filter on r)
     ```
  4. If M2O, generate:
     ```sql
     SELECT 1 FROM related r WHERE r.pk = main.fk AND (filter on r)
     ```
- Wraps relational filters with `EXISTS` (`_some`) or `NOT EXISTS` (`_none`)
- `_count` generates `(SELECT COUNT(*) FROM ...) = @p` (or other operator)

## Implementation Steps

### Step 1: FilterParser (backend/Filters/FilterParser.cs)
- Parse query string into `FilterNode` tree
- Handle both bracket and dot notation
- Typed value conversion
- Relation path detection (segments that aren't operators)

### Step 2: SqlGenerator (backend/Filters/SqlGenerator.cs)
- Walk `FilterNode` tree
- Parameter generation with `@p0..@pN`
- Relation subqueries
- M2M junction traversal
- Test with simple cases first, then relational

### Step 3: Integration with ItemsController
- Parse `filter` query param in `GetItems`
- Pass `FilterNode` to `ItemsService`
- `ItemsService.GetItems` appends WHERE clause to SQL
- Cache collection metas + field metas for relation resolution

### Step 4: Relational operators `_some`/`_none`
- Detect relation paths in filter keys
- Generate EXISTS / NOT EXISTS subqueries
- M2M, O2M, M2O support

### Step 5: Count filters (`_count`)
- Virtual field syntax
- Subquery with COUNT

### Step 6: Parameterized queries
- All values via Dapper `DynamicParameters`
- Type-safe (Guid, int, string, DateTime, bool)

## Test Scenarios

| # | Scenario | Filter | Expected SQL |
|---|----------|--------|-------------|
| 1 | Simple eq | `title[_eq]=Hello` | `WHERE title = @p0` |
| 2 | AND | `title[_eq]=Hi&status[_eq]=draft` | `WHERE title = @p0 AND status = @p1` |
| 3 | OR | `filter[_or][0][title][_eq]=A&filter[_or][1][title][_eq]=B` | `WHERE (title = @p0 OR title = @p1)` |
| 4 | Deep M2M | `images.file_metas_id.url[_eq]=photo.jpg` | `WHERE EXISTS (SELECT 1 FROM posts_files j JOIN file_metas r ON j.file_metas_id = r.id WHERE j.post_id = main.id AND r.url = @p0)` |
| 5 | O2M filter | `comments.body[_contains]=nice` | `WHERE EXISTS (SELECT 1 FROM comments r WHERE r.post_id = main.id AND r.body LIKE '%' || @p0 || '%')` |
| 6 | M2O filter | `author.name[_eq]=Alice` | `WHERE EXISTS (SELECT 1 FROM users r WHERE r.id = main.author_id AND r.name = @p0)` |
| 7 | _some | `images[_some][file_metas_id][url][_eq]=x` | `WHERE EXISTS (SELECT 1 FROM posts_files j JOIN file_metas r ON ...)` (explicit _some same as default) |
| 8 | _none | `images[_none][file_metas_id][url][_eq]=x` | `WHERE NOT EXISTS (SELECT 1 ...)` |
| 9 | _count | `images[_count][_gt]=5` | `WHERE (SELECT COUNT(*) FROM posts_files j WHERE j.post_id = main.id) > @p0` |
| 10 | Mixed | `status[_eq]=published&author.name[_eq]=Bob` | `WHERE status = @p0 AND EXISTS (SELECT 1 FROM users r WHERE r.id = main.author_id AND r.name = @p1)` |

## File Structure

```
backend/
├── Filters/
│   ├── FilterNode.cs         (record definitions)
│   ├── FilterParser.cs       (query string → FilterNode)
│   ├── SqlGenerator.cs       (FilterNode → SQL + params)
│   └── FilterExtensions.cs   (IQueryCollection extension)
backend/
├── Items/
│   └── ItemsService.cs       (integrate filter into GetItems)
```

## Edge Cases

- **Empty filter** → no WHERE clause
- **Unknown field** → throw `BadHttpRequestException` "field not found in collection"
- **Unknown relation** → throw `BadHttpRequestException` "relation not found"
- **Invalid operator** → throw `BadHttpRequestException`
- **`_count` on non-relation** → throw `BadHttpRequestException`
- **Nested OR/AND** → arbitrary depth supported
- **Null values** → `_null` operator, no value parameter
- **Type mismatch** → let PostgreSQL handle, no client-side coercion except bool/int

## Notes — as built (2026-12-10)

The original plan assumed a flat `backend/Filters/` folder. After the modular-monolith
migration the feature landed on the room boundaries instead:

| Concern | File |
|---|---|
| `FilterNode` contract (records crossing the wall) | `backend/src/Modules/DataModel/DataForge.DataModel.Contracts/FilterNode.cs` |
| Query-string → tree parser (bracket, dot, JSON) | `backend/src/Modules/Items/DataForge.Items/FilterParser.cs` |
| Tree → parameterized WHERE (relations, `_count`, search) | `backend/src/Modules/DataModel/DataForge.DataModel/FilterSqlGenerator.cs` |
| Execution + count (alias `t`, 400 translation) | `backend/src/Modules/DataModel/DataForge.DataModel/QueryBuilderService.cs` |
| Wiring | `ItemsController.FindMany` (parses `Request.Query`), `ItemsService.FindManyAsync` (`filter`), `Program.cs` (DI) |

`IDynamicTableStore.FindManyAsync` gained optional `FilterNode? filter` and `string? search`.
`BadHttpRequestException` now maps to `400 VALIDATION_ERROR` in the global exception filter;
Postgres `42703` / `22P02` / `42883` during a filtered read are translated to 400 as well.

### Deviations from the plan

- `FieldFilter`/`RelationFilter`/`RelationCountFilter` are the actual records (no
  `CollectionName`/`RelationPath`; paths are resolved structurally in the generator).
- `_in`/`_nin` compile to `IN (...)` with one parameter per value (not `= ANY(@p)`).
- Values are coerced using field metadata (`INTEGER`, `BIGINT`, `FLOAT`/`DECIMAL`,
  `BOOLEAN`, `UUID`, `DATE`, `STRING`/`TEXT`/`ALIAS`) plus a heuristic for tables
  without metadata (e.g. `file_metas`).
- Virtual fields (notably `file_metas.url`) are not columns and therefore not filterable;
  use `filename_disk` / `type` / `filename_download` instead.

### Verification (live API, 2026-12-10)

17+ cases against `posts` / `authors` / `categories`: `_eq`, `_neq`, `_gte`, `_between`,
`_in`, `_contains`, `_starts_with`, `_ends_with`, `_null`-family, `_and`/`_or`
(numeric-index arrays), explicit `_some`/`_none`, `_count` (`_gte`), dot notation,
explicit JSON, `search`, filter+search, filter+pagination (total correct on page 2),
filter+`fields=` depth resolution. Error cases: unknown field → 400, invalid operator → 400,
`_count` on m2o → 400, unknown column on a metadata-less table → 400.
Arch tests 4/4; solution build 0 errors; frontend build clean.
