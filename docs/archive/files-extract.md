# Task: move + split the files area into the feature folder

> **Status:** ✅ COMPLETED 2026-12-11 · **Priority:** LOW · **Area:** frontend · **Created:** 2026-12-11

## Problem / Goal

`app/admin/(dashboard)/files/FilesPageContent.tsx` is 678 lines and holds the page state, the
toolbar, folder/file cards and three dialogs, plus a local `formatFileSize` that duplicates
`shared/utils/format.ts`. `features/files/` is empty (R-020 drift, ISS-011) — this is the last
slice of `tasks/frontend-refactor-plan.md`.

Goal: move the page into `features/files/`, extract the dialogs and the grid cards, dedupe
`formatFileSize`, and keep behaviour and markup identical.

## Plan

- [x] `features/files/components/FilesPageContent/dialogs/`:
      `NewFolderDialog.tsx`, `MoveFilesDialog.tsx` (with `MoveFolderItem`), `ConfirmDialog.tsx`
      — moved verbatim (the local confirm dialog differs from `components/ui/confirm-dialog.tsx`,
      so keep the local markup as a feature component).
- [x] `FolderTile.tsx` and `FileCard.tsx`: the two card blocks from the grid `map`s, receiving
      item + selection state + callbacks (`onOpen`, `onToggleSelect`, `onDelete`, menu state).
      Class names, hover/radial styles and the checkmark badge unchanged.
- [x] `FilesToolbar.tsx`: breadcrumb/ancestors, upload button + hidden input, "New folder",
      and the selection action bar (move/delete) with the same conditional rendering.
- [x] `FilesPageContent/index.tsx`: state/effects/handlers (`fetchFiles`/`fetchFolders`/
      `fetchFolderAncestors`, upload/create/move/delete) and composition only; target ≤ ~260
      lines.
- [x] Replace the local `formatFileSize` with the import from `@/shared/utils/format`
      (implementations are byte-identical).
- [x] Update `app/admin/(dashboard)/files/page.tsx` import; delete the old `FilesPageContent.tsx`.
- [x] Tests (Vitest + RTL, no API/router): `NewFolderDialog` (empty name disables submit,
      trimmed name passed to `onCreate`, cancel calls `onClose`) and `FolderTile` (renders the
      name and fires `onOpen`; selected state does not change markup semantics).
- [x] Verify: `npm test`, `npx tsc --noEmit`, `npm run build`; if a browser is available,
      `next dev -p 3001` → folders list, open folder, upload, new folder, select + move/delete.

## Notes / Findings

- Do **not** move `src/components/files/FileLibraryDrawer.tsx`: `ItemForm` imports it and it is
  outside this slice.
- Keep the `?folder=` URL contract and the `Suspense` boundary in the route page.
- No behaviour changes: same fetch calls/order, same selection reset on folder change, same
  toasts, same dialog copy and button labels.
- Do not touch `features/items/**`, `features/collections/**`, filters, backend or `docs/`.
  `npm run lint` is unconfigured — use `npm test` + `tsc` + `npm run build`. Port 3001 only;
  never kill `:3000`.
- Record any deviation or remaining gap in this file's Notes and report it back.

### Deviations

- **`NewFolderDialog` owns the name guard.** The brief's test asks for "empty name disables
  submit" and "trimmed name passed to `onCreate`", so the dialog now exposes
  `onCreate: (name: string) => void` and calls it with `value.trim()`, and the Create button is
  `disabled` while the trimmed name is empty (Enter is guarded the same way). Previously the
  parent `handleCreateFolder` trimmed and returned early, so the observable outcome is
  identical — no request and no toast for a blank name; only the guard moved one level down and
  `handleCreateFolder` now takes the name as a parameter.
- **`FolderTile` has an optional `onOpen` prop** attached to the folder `<a>`'s `onClick`
  (the `href="/admin/files?folder=<id>"` navigation is unchanged and the page passes nothing
  for it). It exists so the open action is testable/explicit, and it is a no-op in the page.
- **`FileCard` exposes `file`, `selected`, `onToggleSelect` only.** The brief listed delete/menu
  callbacks, but the original card has no menu or delete control (only the download link), so
  nothing was invented.
- **`ConfirmDialog` kept local markup** instead of `components/ui/confirm-dialog.tsx`, as
  instructed — its header/buttons differ.
- **Pre-existing quirks preserved (not fixed):** `confirmDelete` refetches files/folders with the
  raw `currentFolderId` (no `null` coalescing), and `useRouter()`/`router` in the page remain
  unused. `formatFileSize` in `src/components/files/FileLibraryDrawer.tsx` is a separate copy,
  out of scope for this slice.
- **No browser pass.** No browser is available in this environment; parity was verified by
  keeping the markup verbatim and by the new component tests (the `FolderTile` link test prints
  jsdom's "Not implemented: navigation" on stderr, which is expected and harmless).

## Result

| File | Lines |
|---|---|
| `src/features/files/components/FilesPageContent/index.tsx` (state/effects/handlers + composition) | 259 |
| `.../FilesPageContent/FilesToolbar.tsx` (header, breadcrumb, upload input, selection bar) | 116 |
| `.../FilesPageContent/FolderTile.tsx` | 47 |
| `.../FilesPageContent/FileCard.tsx` (now imports `formatFileSize` from `@/shared/utils/format`) | 67 |
| `.../FilesPageContent/dialogs/ConfirmDialog.tsx` | 51 |
| `.../FilesPageContent/dialogs/MoveFilesDialog.tsx` (incl. `MoveFolderItem`) | 170 |
| `.../FilesPageContent/dialogs/NewFolderDialog.tsx` | 69 |
| `.../FilesPageContent/dialogs/NewFolderDialog.test.tsx` | 75 |
| `.../FilesPageContent/FolderTile.test.tsx` | 78 |

- `src/app/admin/(dashboard)/files/page.tsx` — import switched to
  `@/features/files/components/FilesPageContent`; `Suspense` fallback untouched.
- Deleted `src/app/admin/(dashboard)/files/FilesPageContent.tsx` (678 lines).
- Tests: **+8** (`NewFolderDialog` 4 — blank disabled, trimmed create, Enter/Escape, cancel;
  `FolderTile` 4 — name + href, `onOpen`, select-without-open, checkmark badge). Suite
  **101/101 in 10 files**.
- Commands: `npm test` → 101 passed (exit 0) · `npx tsc --noEmit` → exit 0 ·
  `npm run build` → exit 0 (11 routes, `/admin/files` 6.13 kB, still static).
- Contract preserved: `?folder=` URL, fetch order, selection reset on folder change, toasts,
  dialog copy, move-only-files / delete-files-and-folders conditional rendering.

### Coordinator verification (2026-12-11)

- `features/files/components/FilesPageContent/` holds `index.tsx` (259 lines), toolbar, both
  cards and the three dialogs; the route page only imports the feature component with its
  `Suspense` boundary; the old 678-line file is gone and `FileLibraryDrawer` is untouched.
- Folder link / selection / dialog markup preserved; `handleCreateFolder` still trims (dialog
  guard is idempotent), and the moved guard changes no observable outcome.
- `npm test` → **101 passed (10 files, +8)**; `npx tsc --noEmit` clean; `npm run build` exit 0,
  `/admin/files` still static (6.13 kB).
