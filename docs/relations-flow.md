# Relations — Complete Flow

## 4 Relation Types

| Type | Special | DB Implementation | FK Column On | Has FieldMeta? |
|------|---------|-------------------|-------------|----------------|
| Many-to-One | `m2o` | FK on current table | current table | ✅ Yes |
| One-to-Many | `o2m` | FK on related table | **related** table | ✅ Yes (on parent, `type=ALIAS`) |
| Many-to-Many | `m2m` | Junction table with 2 FKs | junction table | ✅ Yes (on parent, `type=ALIAS`) |
| File (single) | `file` | FK on current → `file_metas` | current table | ✅ Yes |
| Files (multiple) | `files` | Junction table → `file_metas` | `col_*_files` | ✅ Yes |

---

## M2O (Many-to-One)

**Example:** add field `author` with M2O relation to `authors` on `posts` collection

### What happens in FieldsService.CreateAsync (line 122-143):

1. **DDL**: `AddForeignKeyColumnAsync(posts_table, "author", authors_table, "id", required, pkType)`
   - SQL: `ALTER TABLE "col_posts" ADD COLUMN IF NOT EXISTS "author" UUID REFERENCES "col_authors" ("id") ON DELETE SET NULL`
   - FK column `author` is added to `col_posts`

2. **FieldMeta** created on `posts` collection:
   ```json
   { "name": "author", "type": "UUID", "special": "m2o", "interface": null }
   ```

3. **RelationMeta** created:
   ```
   ManyCollection = "col_posts"
   ManyField      = "author"
   OneCollection  = "col_authors"
   OneField       = null        // null means M2O
   ```

### API Read Resolution (ItemsService.ResolveRelations line 247-251):

**Depth 0** (no `?fields=`): `row["author"] = "uuid-value"` — raw FK ID

**Depth 1+** (`?fields=author.*`): calls `ResolveM2O()`:
1. Query `RelationMeta` where `ManyCollection == tableName && ManyField == "author" && OneField == null`
2. Gets `OneCollection = "col_authors"`
3. `SELECT * FROM "col_authors" WHERE id = @fkValue`
4. `row["author"] = { id: "uuid", name: "John", ... }` — full object

### API Save (ValidateAndSanitizeBody line 649):

M2O is NOT skipped — the value passes through `CoerceValue()` and is stored directly in the FK column.

**Payload:** `{ "author": "uuid-value" }`
**SQL:** `UPDATE "col_posts" SET "author" = @val WHERE id = @id`

---

## O2M (One-to-Many)

**Example:** add field `comments` with O2M relation to `comments` on `posts` collection

### What happens in FieldsService.CreateAsync (line 144-168):

1. **DDL**: `AddForeignKeyColumnAsync(comments_table, "posts_id", posts_table, "id", false, pkType)`
   - SQL: `ALTER TABLE "col_comments" ADD COLUMN IF NOT EXISTS "posts_id" INTEGER REFERENCES "col_posts" ("id") ON DELETE SET NULL`
   - FK column `posts_id` is added to `col_comments` (the **related** table, NOT `col_posts`)

2. **FieldMeta** created on `posts` collection:
   ```json
   { "name": "comments", "type": "ALIAS", "special": "o2m", "interface": null }
   ```
   - **No** column added to `col_posts` (type=ALIAS means virtual)

3. **RelationMeta** created:
   ```
   ManyCollection = "col_comments"
   ManyField      = "posts_id"
   OneCollection  = "col_posts"
   OneField       = "comments"     // set for O2M, links back to parent field
   ```

4. **⚠ GAP:** No `FieldMeta` is created on `comments` collection for the `posts_id` FK column. The column exists in DB but has no metadata entry. The comments form cannot render a post selector because `GET /fields` for comments never returns `posts_id`.

### API Read Resolution (ItemsService.ResolveRelations line 253-259):

**Depth 0** (`?fields=comments` or no fields): calls `ResolveO2MIds()`:
1. Query `RelationMeta` where `OneCollection == "col_posts" && OneField == "comments"`
2. Gets `ManyCollection = "col_comments"`, `ManyField = "posts_id"`
3. `SELECT id FROM "col_comments" WHERE "posts_id" = @thisPostId`
4. `row["comments"] = [3, 7, 12]` — array of child IDs

**Depth 1+** (`?fields=comments.*`): calls `ResolveO2MObjects()`:
1. Same relation lookup
2. `SELECT * FROM "col_comments" WHERE "posts_id" = @thisPostId`
3. `row["comments"] = [{ id: 3, body: "...", posts_id: 1 }, ...]` — full child objects

### API Save (ValidateAndSanitizeBody line 649):

O2M is **skipped** — `row[field.Special == "o2m"]` → `continue`. The value is NOT stored in the current table (no column exists). FK is on the child side, set when creating/updating the child item individually.

---

## M2M (Many-to-Many)

**Example:** add field `tags` with M2M relation to `tags` on `posts` collection

### What happens in FieldsService.CreateAsync (line 202-242):

1. **DDL**: `CreateJunctionTableAsync()`
   - SQL:
   ```sql
   CREATE TABLE "col_posts_col_tags" (
     id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
     "posts_id" INTEGER REFERENCES "col_posts" ("id") ON DELETE CASCADE,
     "tags_id" INTEGER REFERENCES "col_tags" ("id") ON DELETE CASCADE
   )
   ```

2. **FieldMeta** created on `posts` collection:
   ```json
   { "name": "tags", "type": "ALIAS", "special": "m2m", "interface": null,
     "options": { "junctionCollection": "col_posts_col_tags",
                  "junctionField": "posts_id",
                  "relatedJunctionField": "tags_id" } }
   ```

3. **Two RelationMetas** created:
   ```
   1. ManyCollection = "col_posts_col_tags"  2. ManyCollection = "col_posts_col_tags"
      ManyField      = "tags_id"                 ManyField      = "posts_id"
      OneCollection  = "col_tags"                OneCollection  = "col_posts"
      OneField       = null                      OneField       = "tags"
   ```

### API Read Resolution (ItemsService.ResolveRelations line 261-268):

**Depth 0**: calls `ResolveM2MIds()` → queries junction: `SELECT "tags_id" FROM "col_posts_col_tags" WHERE "posts_id" = @id` → `row["tags"] = [1, 5, 8]`

**Depth 1** (`?fields=tags.*`): calls `ResolveM2MJunction()` with depth=1 → returns full junction rows: `[{ id: "j1", posts_id: 1, tags_id: 1 }, ...]`

**Depth 2** (`?fields=tags.*.*`): resolves each FK in junction to full objects: `[{ ..., tags_id: { id: 1, name: "tech" } }, ...]`

### API Save (ValidateAndSanitizeBody + SaveM2mRelations):

**ValidateAndSanitizeBody**: M2M is **skipped** (line 649), value not stored in current table.

**SaveM2mRelations** (line 585-622): after the main INSERT/UPDATE, deletes all existing junction rows and re-inserts:
```sql
DELETE FROM "col_posts_col_tags" WHERE "posts_id" = @ItemId
INSERT INTO "col_posts_col_tags" ("posts_id", "tags_id") VALUES (@ItemId, @RelId)
```

**Payload:** `{ "tags": [1, 5, 8] }` — array of related IDs

---

## File (single) — special M2O to file_metas

**Example:** add field `cover` with interface `image` on `posts`

### What happens (line 105-121):

1. **DDL**: `AddForeignKeyColumnAsync(posts_table, "cover", "file_metas", "id", required, "uuid")`
   - SQL: `ALTER TABLE "col_posts" ADD COLUMN IF NOT EXISTS "cover" UUID REFERENCES "file_metas" ("id") ON DELETE SET NULL`
   - FK column `cover` on `col_posts`

2. **FieldMeta**: `{ "name": "cover", "type": "UUID", "special": "file", "interface": "image" }`

3. **RelationMeta**:
   ```
   ManyCollection = "col_posts"
   ManyField      = "cover"
   OneCollection  = "file_metas"
   OneField       = null
   ```

### API: treated same as M2O for both read (line 247-250: `case "m2o": case "file":`) and save (line 649: NOT skipped, value stored in FK column).

---

## Files (multiple) — special M2M to file_metas

**Example:** add field `images` with interface `files` on `posts`

### What happens (line 169-201):

1. **DDL**: Creates junction table `col_posts_files` with `posts_id` and `file_metas_id` columns
2. **FieldMeta**: `{ "name": "images", "type": "ALIAS", "special": "files", "interface": "files" }`
3. **Two RelationMetas** + field `Options` with junction config

### API: treated same as M2M for both read and save.

---

## Summary: What Gets Created Per Relation

| Step | M2O | O2M | M2M | file | files |
|------|-----|-----|-----|------|-------|
| FK column on | current table | **related** table | junction table | current table | junction table |
| FieldMeta on | current collection | current collection | current collection | current collection | current collection |
| FieldMeta for FK on related? | No (FK is auto, not editable) | **No — GAP** | N/A (junction is internal) | No | N/A |
| RelationMeta entries | 1 | 1 | 2 | 1 | 2 |
| Special | m2o | o2m | m2m | file | files |

## Key Gap: O2M Missing FieldMeta for FK Column

When you create O2M on `posts` → `comments`:
- A FK column `posts_id` is created in `col_comments`
- **No FieldMeta** is created for `posts_id` on the `comments` collection
- Result: `GET /api/v1/collections/{commentsId}/fields` doesn't return `posts_id`
- The comments form has no dropdown to select a parent post

**To fix**: either auto-create a FieldMeta for the FK column on the related collection, or make the user manually create an M2O field on `comments`.

## ValidateAndSanitizeBody — Current Skip Logic

| Special | Stored in DB? | Why |
|---------|---------------|-----|
| null | ✅ Yes | Normal field |
| m2o | ✅ Yes | FK stored directly |
| **file** | ✅ Yes | **Fixed** — was incorrectly skipped before |
| o2m | ❌ Skipped | No column on this table |
| m2m | ❌ Skipped | Uses junction table |
| files | ❌ Skipped | Uses junction table |
