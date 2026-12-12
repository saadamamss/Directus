# Task: require authentication for the Items API

> ✅ **COMPLETED 2026-12-10**
>
> **Status:** DONE · **Priority:** HIGH · **Area:** backend · **Created:** 2026-12-10

## Problem / Goal

`ItemsController` is the only data-model controller without `[Authorize]`: anonymous
`GET/POST/PATCH/DELETE /api/v1/items/*` return success, while collections/fields return 401
(found while adding the integration suite). Capture and edit forms already send the HttpOnly
cookie, so locking the controller down does not change frontend behaviour.

## Plan

- [x] Add `[Authorize]` to `ItemsController` (same as `CollectionsController` / `FieldsController`).
- [x] Integration test: anonymous request to `/api/v1/items/...` returns 401; authenticated client still reads items.
- [x] Verify live: restart API, anonymous items → 401, cookie items → 200.
- [x] Run integration + arch tests; update task + `docs/progress.md` (Known Issues → fixed), archive, commit.

## Notes / Findings

- Decision by the user 2026-12-10: item access is admin-only; there is no public-role system.
- Keep the fix minimal — no permission model, just authentication.

## Result (2026-12-10)

- `ItemsController` now carries `[Authorize]`, matching `CollectionsController` / `FieldsController`.
- New integration test `Items_require_authentication` asserts anonymous `GET /api/v1/items/any_collection` → 401; the existing items CRUD/filter/lifecycle tests prove the authenticated path still works.

### Verification

| Check | Result |
|---|---|
| `dotnet build DataForge.slnx` | 0 errors |
| Integration suite | **9/9 passed** (was 8 + this one) |
| Arch walls | pass |
| Live API, anonymous `GET /api/v1/items/posts` | **401** |
| Live API, authenticated `GET /api/v1/items/posts` | **200** |
| Live API health / login | 200 / 200 |

No runtime errors in the API log. Frontend is unaffected — every items request already carries the HttpOnly cookie.
