# Task: move + split the collections area into the feature folder

> **Status:** ✅ COMPLETED 2026-12-11 · **Priority:** LOW · **Area:** frontend · **Created:** 2026-12-10

## Problem / Goal

`src/features/collections/` is empty while `src/components/collections/` holds
`CreateCollectionForm.tsx` (323 lines: zod schema, react-hook-form, two tabs, drawer chrome)
and `DataModelList.tsx` (208 lines). That is R-020 drift (ISS-011) and the next slice of
`tasks/frontend-refactor-plan.md`.

Goal: move the area under `features/collections/`, split the form into shell + two tab
components + a shared schema module, and keep behaviour identical.

## Plan

- [x] `src/features/collections/components/CreateCollectionForm/constants.ts`:
      export `collectionFormSchema` (the current zod schema, unchanged), `FormData`,
      `COLLECTION_FORM_TABS`, `TabId`.
- [x] `tabs/SetupTab.tsx`: name / singleton / primary key / pk type, receiving what it needs
      from react-hook-form (`register`, `errors`, `pkType`, `setValue`) as props. Markup,
      ids (`col-name`, `col-pk`, …) and class names unchanged.
- [x] `tabs/OptionalFieldsTab.tsx`: the six system-field checkboxes, `register` prop only.
- [x] `index.tsx`: the drawer chrome (nav, header, submit button, footer form id
      `create-collection-form`), tab switch and `useForm` state; delete the stray
      `console.log` in `onSubmit` (no other submit changes).
- [x] Move `DataModelList.tsx` to `src/features/collections/components/DataModelList.tsx`
      (same content), update its import of the form and the import in
      `app/admin/(dashboard)/settings/data-model/page.tsx`.
- [x] Confirm nothing imports `@/components/collections/*` any more; delete the old folder.
- [x] Tests (Vitest, no API/router): `constants.test.ts` — name rules (empty → error,
      `Bad-Name` → error, `posts_2` rejected by the current `/^[a-z_]+$/`, valid snake_case),
      defaults (`pkType: auto-increment`, every toggle `false`), and exactly two tabs with the
      expected ids.
- [x] Verify: `npm test`, `npx tsc --noEmit`, `npm run build`; if a browser is available,
      `next dev -p 3001` → settings/data-model: open the drawer via `?new`, switch tabs,
      submit with a valid name, invalid name shows the same error.

## Notes / Findings

- Do **not** change the contract: same payload (`collection`, `meta.primaryKey`,
  `meta.pkType`, `schema.*`), same drawer open/close (`?new`, `router.push`), same validation
  messages and `mode: "onChange"`, same disabled-until-valid submit button.
- Pre-existing quirk, **record only, do not fix**: `singleton` is in the schema and UI but is
  not sent in the create payload.
- `DataModelList` uses `useSearchParams` and is wrapped in `Suspense` by the page — keep that
  boundary intact.
- Do not touch `features/items/**`, filters, `ItemForm/**`, backend or `docs/`. `npm run lint`
  is unconfigured — use `npm test` + `tsc` + `npm run build`. Port 3001 only; never kill `:3000`.
- Record any deviation in this file's Notes and report it back.

### Deviations

- `DataModelList` is a single file at `components/DataModelList.tsx` (as the task brief asks),
  not the `DataModelList/{index.tsx,CollectionRow.tsx}` folder shown in the older target tree;
  splitting that component is left for a later slice.
- No browser pass was run (no browser available in this environment): drawer `?new`, tab switch
  and submit were verified only by `tsc`/build and by keeping the markup byte-identical, not
  visually.

## Result

- **Files added:** `src/features/collections/components/CreateCollectionForm/constants.ts`,
  `.../tabs/SetupTab.tsx`, `.../tabs/OptionalFieldsTab.tsx`, `.../index.tsx`,
  `.../constants.test.ts`
- **Files moved:** `src/components/collections/DataModelList.tsx` →
  `src/features/collections/components/DataModelList.tsx` (only the form import changed)
- **Files updated:** `src/app/admin/(dashboard)/settings/data-model/page.tsx` (import path)
- **Deleted:** `src/components/collections/` (old `CreateCollectionForm.tsx` + folder)
- **Payload / behaviour:** unchanged (`collection`, `meta.primaryKey`, `meta.pkType`,
  `schema.*`; `?new` open/close; messages; `mode: "onChange"`; disabled-until-valid submit).
  Stray `console.log` removed from `onSubmit`. `Suspense` boundary kept.
- **Tests:** `npm test` → 8 files, **93 tests passing** (86 pre-existing + 7 new).
- **Typecheck:** `npx tsc --noEmit` → exit 0.
- **Build:** `npm run build` → exit 0 (10/10 static pages, 11 routes).

### Coordinator verification (2026-12-11)

- `features/collections/` holds the schema module, both tabs, the shell and `DataModelList`;
  `grep components/collections` → none; old folder deleted; `settings/data-model/page.tsx`
  points at the feature import and the `Suspense` boundary is intact.
- Shell keeps the payload, `?new` behaviour, `mode: "onChange"`, the `create-collection-form`
  id and the disabled-until-valid submit; the stray `console.log` is gone.
- `npm test` → **93 passed (8 files, +7 schema/tab tests)**; `npx tsc --noEmit` clean;
  `npm run build` exit 0 (10/10).
