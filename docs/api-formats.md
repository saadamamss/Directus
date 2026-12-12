## collections
{
    "success": true,
    "message": "Operation successful",
    "code": "SUCCESS",
    "data": [
        {
            "collection": "posts",
            "meta": {
                "id": 2,
                "name": "posts",
                "tableName": "posts",
                "singleton": false,
                "primaryKey": "id",
                "pkType": "auto-increment",
                "createdAt": "2026-05-24T03:34:42.606856Z",
                "updatedAt": "2026-05-24T03:34:42.606856Z"
            },
            "schema": {
                "name": "posts",
                "primaryKeyType": "integer"
            }
        },
        {
            "collection": "comments",
            "meta": {
                "id": 3,
                "name": "comments",
                "tableName": "comments",
                "singleton": false,
                "primaryKey": "id",
                "pkType": "auto-increment",
                "createdAt": "2026-05-24T03:47:40.78316Z",
                "updatedAt": "2026-05-24T03:47:40.78316Z"
            },
            "schema": {
                "name": "comments",
                "primaryKeyType": "integer"
            }
        }
    ]
}


## Fields

{
    "success": true,
    "message": "Operation successful",
    "code": "SUCCESS",
    "data": [
        {
            "collection": "posts",
            "field": "sort",
            "type": "INTEGER",
            "meta": {
                "id": 7,
                "collectionId": 2,
                "name": "sort",
                "label": "Sort",
                "required": false,
                "sortOrder": 0,
                "hidden": true,
                "readonly": true,
                "searchable": false,
                "width": "full",
                "note": null,
                "interface": null,
                "special": null,
                "options": null,
                "isSystem": true,
                "createdAt": "2026-05-24T03:34:42.740324Z",
                "updatedAt": "2026-05-24T03:34:42.740324Z"
            },
            "schema": {
                "dbType": "INTEGER",
                "defaultValue": "0",
                "maxLength": null,
                "isNullable": true,
                "isUnique": false,
                "isIndexed": false
            }
        },
        {
            "collection": "posts",
            "field": "images",
            "type": "ALIAS",
            "meta": {
                "id": 18,
                "collectionId": 2,
                "name": "images",
                "label": "images",
                "required": true,
                "sortOrder": 0,
                "hidden": false,
                "readonly": false,
                "searchable": false,
                "width": "full",
                "note": null,
                "interface": "files",
                "special": "files",
                "options": null,
                "isSystem": false,
                "createdAt": "2026-05-24T13:52:36.712558Z",
                "updatedAt": "2026-05-24T13:52:36.712558Z"
            },
            "schema": {
                "dbType": "",
                "defaultValue": null,
                "maxLength": null,
                "isNullable": false,
                "isUnique": false,
                "isIndexed": false
            }
        },
        {
            "collection": "posts",
            "field": "created_at",
            "type": "DATE",
            "meta": {
                "id": 8,
                "collectionId": 2,
                "name": "created_at",
                "label": "Created At",
                "required": false,
                "sortOrder": 0,
                "hidden": true,
                "readonly": true,
                "searchable": false,
                "width": "full",
                "note": null,
                "interface": null,
                "special": null,
                "options": null,
                "isSystem": true,
                "createdAt": "2026-05-24T03:34:42.744781Z",
                "updatedAt": "2026-05-24T03:34:42.744781Z"
            },
            "schema": {
                "dbType": "DATE",
                "defaultValue": null,
                "maxLength": null,
                "isNullable": true,
                "isUnique": false,
                "isIndexed": false
            }
        },
        {
            "collection": "posts",
            "field": "comments",
            "type": "ALIAS",
            "meta": {
                "id": 22,
                "collectionId": 2,
                "name": "comments",
                "label": "comments",
                "required": false,
                "sortOrder": 0,
                "hidden": false,
                "readonly": false,
                "searchable": false,
                "width": "full",
                "note": null,
                "interface": "list-o2m",
                "special": "o2m",
                "options": {
                    "displayTemplate": "{{content}}",
                    "enableCreate": true,
                    "enableSelect": true
                },
                "isSystem": false,
                "createdAt": "2026-05-24T14:06:27.320314Z",
                "updatedAt": "2026-05-24T14:06:27.320314Z"
            },
            "schema": {
                "dbType": "",
                "defaultValue": null,
                "maxLength": null,
                "isNullable": true,
                "isUnique": false,
                "isIndexed": false
            }
        },
        {
            "collection": "posts",
            "field": "title",
            "type": "STRING",
            "meta": {
                "id": 19,
                "collectionId": 2,
                "name": "title",
                "label": "title",
                "required": true,
                "sortOrder": 0,
                "hidden": false,
                "readonly": false,
                "searchable": false,
                "width": "full",
                "note": null,
                "interface": "input",
                "special": null,
                "options": null,
                "isSystem": false,
                "createdAt": "2026-05-24T13:56:04.51523Z",
                "updatedAt": "2026-05-24T18:32:09.766744Z"
            },
            "schema": {
                "dbType": "VARCHAR(255)",
                "defaultValue": "''::character varying",
                "maxLength": 255,
                "isNullable": false,
                "isUnique": false,
                "isIndexed": false
            }
        },
        {
            "collection": "posts",
            "field": "updated_at",
            "type": "DATE",
            "meta": {
                "id": 9,
                "collectionId": 2,
                "name": "updated_at",
                "label": "Updated At",
                "required": false,
                "sortOrder": 0,
                "hidden": true,
                "readonly": true,
                "searchable": false,
                "width": "full",
                "note": null,
                "interface": null,
                "special": null,
                "options": null,
                "isSystem": true,
                "createdAt": "2026-05-24T03:34:42.748227Z",
                "updatedAt": "2026-05-24T03:34:42.748227Z"
            },
            "schema": {
                "dbType": "DATE",
                "defaultValue": null,
                "maxLength": null,
                "isNullable": true,
                "isUnique": false,
                "isIndexed": false
            }
        },
        {
            "collection": "posts",
            "field": "id",
            "type": "INTEGER",
            "meta": {
                "id": 6,
                "collectionId": 2,
                "name": "id",
                "label": "ID",
                "required": true,
                "sortOrder": 0,
                "hidden": true,
                "readonly": true,
                "searchable": false,
                "width": "full",
                "note": null,
                "interface": null,
                "special": null,
                "options": null,
                "isSystem": true,
                "createdAt": "2026-05-24T03:34:42.686889Z",
                "updatedAt": "2026-05-24T03:34:42.686889Z"
            },
            "schema": {
                "dbType": "INTEGER",
                "defaultValue": "nextval('posts_id_seq'::regclass)",
                "maxLength": null,
                "isNullable": false,
                "isUnique": false,
                "isIndexed": false
            }
        },
        {
            "collection": "comments",
            "field": "posts_id",
            "type": "INTEGER",
            "meta": {
                "id": 23,
                "collectionId": 3,
                "name": "posts_id",
                "label": "posts_id",
                "required": false,
                "sortOrder": 0,
                "hidden": true,
                "readonly": false,
                "searchable": false,
                "width": "full",
                "note": null,
                "interface": "m2o",
                "special": "m2o",
                "options": {
                    "displayTemplate": "{{title}}"
                },
                "isSystem": false,
                "createdAt": "2026-05-24T14:06:27.389518Z",
                "updatedAt": "2026-05-24T16:54:53.328162Z"
            },
            "schema": {
                "dbType": "INTEGER",
                "defaultValue": null,
                "maxLength": null,
                "isNullable": true,
                "isUnique": false,
                "isIndexed": false
            }
        },
        {
            "collection": "comments",
            "field": "content",
            "type": "STRING",
            "meta": {
                "id": 11,
                "collectionId": 3,
                "name": "content",
                "label": "content",
                "required": true,
                "sortOrder": 0,
                "hidden": false,
                "readonly": false,
                "searchable": false,
                "width": "full",
                "note": null,
                "interface": "input",
                "special": null,
                "options": {
                    "placeholder": "Enter Content"
                },
                "isSystem": false,
                "createdAt": "2026-05-24T03:48:05.208862Z",
                "updatedAt": "2026-05-24T18:32:10.028803Z"
            },
            "schema": {
                "dbType": "VARCHAR(255)",
                "defaultValue": "''::character varying",
                "maxLength": 255,
                "isNullable": false,
                "isUnique": false,
                "isIndexed": false
            }
        },
        {
            "collection": "comments",
            "field": "id",
            "type": "INTEGER",
            "meta": {
                "id": 10,
                "collectionId": 3,
                "name": "id",
                "label": "ID",
                "required": true,
                "sortOrder": 0,
                "hidden": true,
                "readonly": true,
                "searchable": false,
                "width": "full",
                "note": null,
                "interface": null,
                "special": null,
                "options": null,
                "isSystem": true,
                "createdAt": "2026-05-24T03:47:40.899309Z",
                "updatedAt": "2026-05-24T03:47:40.899309Z"
            },
            "schema": {
                "dbType": "INTEGER",
                "defaultValue": "nextval('comments_id_seq'::regclass)",
                "maxLength": null,
                "isNullable": false,
                "isUnique": false,
                "isIndexed": false
            }
        }
    ]
}



## relations
{
    "success": true,
    "message": "Operation successful",
    "code": "SUCCESS",
    "data": [
        {
            "collection": "comments",
            "field": "posts_id",
            "relatedCollection": "posts",
            "meta": {
                "id": 5,
                "manyCollection": "comments",
                "manyField": "posts_id",
                "oneCollection": "posts",
                "oneField": "comments",
                "oneDeselectAction": null,
                "junctionField": null
            },
            "schema": {
                "constraintName": "comments_posts_id_fkey",
                "table": "comments",
                "column": "posts_id",
                "foreignKeySchema": "public",
                "foreignKeyTable": "posts",
                "foreignKeyColumn": "id",
                "onUpdate": "NO ACTION",
                "onDelete": "SET NULL",
                "junctionCollection": null,
                "junctionField": null,
                "relatedJunctionField": null
            }
        }
    ]
}

## items — list query (`GET /api/v1/items/{collection}`)

Query parameters (all optional):

| Param | Meaning |
|---|---|
| `page` | 1-based page (default 1) |
| `limit` | page size, default 20, **clamped to 100** — a larger value is silently reduced and the response's `limit` reports the applied value, not the requested one |
| `fields` | relation depth only (e.g. `*.*`); it does **not** project SQL columns — every stored column is transferred |
| `search` | case-insensitive contains across STRING/TEXT fields |
| `filter[...]` | Directus-style filter tree (see below) |

`total` always reflects the **filtered** row count.

**Pagination cap.** `limit` is clamped to 100 (`QueryBuilderService.FindManyAsync`); there is no error
or `truncated` flag. To read more than 100 rows, page through with `page`, and always read `limit`
back from the response instead of assuming the requested value was honoured. Cursor pagination and
column projection are not implemented.

**`fields` depth semantics** (pinned by `tests/DataForge.IntegrationTests/ItemsRelationsTests.cs`):
`*.*` resolves every alias field one level (m2o/o2m/m2m rows become objects). A bare `*.*.*` does
**not** recurse into a related row's own relations — an m2o stays one object with its inner FK as a
raw id; only m2m junction FKs expand at depth 2. Deeper traversal requires an explicit per-path
config (e.g. `author.company.*`). Relation arrays are returned **without an ORDER BY** — treat them
as sets, not ordered lists.

### Filter syntax

```
?filter[title][_eq]=Hello
?filter[status][_in][]=published&filter[status][_in][]=draft
?filter[author][name][_eq]=Alice              # relation traversal (implicit _some)
?filter[categories][_count][_gte]=2
?filter[categories][_none][name][_eq]=News
?filter[_or][0][title][_eq]=A&filter[_or][1][title][_eq]=B
?filter.author.name._eq=Alice                 # dot notation
?filter={"title":{"_eq":"Hello"}}             # explicit JSON (URL-encoded)
```

Operators: `_eq _neq _lt _lte _gt _gte _in _nin _null _nnull _empty _nempty _contains _ncontains _starts_with _ends_with _between`.
Logical: `_and`, `_or` (arrays of nodes). Relations: `_some`, `_none`, `_count`.
Values are coerced against the field's metadata type (INTEGER, BOOLEAN, UUID, DATE, FLOAT/DECIMAL, STRING/TEXT).

Unknown fields/operators and invalid relation usage return
`400 VALIDATION_ERROR` (`{success:false,message,code,data:null}`); invalid SQL types
(e.g. filtering a virtual field such as `file_metas.url`) also return 400.
Filtering `o2m`/`m2m` fields directly is rejected — use a relation path or `_count`;
`m2o` and `file` columns (real FK columns) can be compared directly or traversed.
