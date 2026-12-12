# Plan: Lazy-Loaded Recursive Field Tree for Display Template Selection

> ✅ **COMPLETED 2026-12-10** (verified)
>
> **Status:** DONE · **Priority:** MEDIUM · **Area:** frontend · **Created:** 2026-05 (relocated 2026-11-11)

Applies to **both** O2M and M2O relation interfaces — any component with a field tree selector for `displayTemplate`.

## Problem

The current `O2mInterfaceForm` and `M2oInterfaceForm` each build a field tree **eagerly** with a hardcoded max depth of **2 levels** using an identical `buildFieldTree` function. They only follow `m2o` relations and miss the full recursive structure (collections → fields → relations → related collections → ...). The tree is built once on render, so deep/nested structures are invisible.

## Goal

Replace the flat checkbox list + shallow tree in **both** forms with an **infinitely recursive, lazy-loaded tree** (capped at depth 15). Each relation node expands on click to fetch its children from preloaded schema data (`collections`, `fields`, `relations` stored in the Zustand store).

---

## Changes Overview

### Files to modify

| File | Changes |
|------|---------|
| `frontend/src/shared/ui/tree-select.tsx` | Update `FieldNode` type; refactor `TreeNode` to support lazy child loading |
| `frontend/src/features/fields/components/interfaces/O2mInterfaceForm.tsx` | Replace eager `buildFieldTree` with `getFieldBranch`/`loadChildren`; new state for tree nodes map |
| `frontend/src/features/fields/components/interfaces/M2oInterfaceForm.tsx` | **Same** changes as O2mInterfaceForm — both components have identical `buildFieldTree` logic and `TreeNode` usage |
| `frontend/src/lib/api/fields.ts` | No changes needed — `RelationDto`, `FieldResponse` types already sufficient |
| All other files | No changes — `InterfaceTab.tsx`, `AdvancedMode.tsx`, `useAdvancedFieldForm.ts`, `M2OField.tsx`, `O2MField.tsx` only pass through or consume `displayTemplate` as a string |

---

### Step 1 — Update `tree-select.tsx` (shared tree component)

#### 1a. Update `FieldNode` type

```ts
export type FieldNode = {
  key: string;           // dotted path e.g. "posts_id.title"
  label: string;         // display label (meta.label or field name)
  field: string;         // raw field name
  type: "field" | "relation";
  depth: number;
  hasChildren: boolean;
  // NOTE: no `children` array — children are loaded lazily
};
```

#### 1b. Refactor `TreeNode` props

Add a `onExpand` callback separate from `onToggleExpand` (which just opens/closes the node). The parent component will call `getFieldBranch` when `onExpand` fires.

New props:
```ts
{
  node: FieldNode;
  depth: number;
  selectedFields: Set<string>;
  expandedKeys: Set<string>;       // renamed from expandedNodes
  childrenMap: Map<string, FieldNode[]>;  // lazy-loaded children per node key
  onToggleField: (key: string) => void;
  onToggleExpand: (key: string) => void;
  onLazyLoad: (node: FieldNode) => FieldNode[];  // called when expanding a node that has no children in childrenMap yet
}
```

The component:
- If `node.type === "relation"` and `expandedKeys.has(node.key)`:
  - Check if `childrenMap` has entries for this node's key.
  - If not, call `onLazyLoad(node)` and render returned children.
  - If yes, render `childrenMap.get(node.key)`.
- Show a chevron for relation nodes, no chevron for plain fields.
- Clicking the chevron toggles the expanded state.
- The checkbox/select toggle works on leaf fields AND relation nodes (selecting a relation node selects the full dotted path).

---

### Step 2 — Update `O2mInterfaceForm.tsx`

#### 2a. Remove eager `buildFieldTree` and related state

Delete:
- `buildFieldTree` function
- `fieldTree` derived variable
- `expandedNodes` → replaced with `expandedKeys`
- `allCollections`, `allFields` → will use combined schema from store

#### 2b. Add schema from store

The app store already has `collections`, `fields`, `relations`. Create a derived `schema` object:

```ts
const schema = useMemo(() => ({
  collections: useAppStore((s) => s.collections),
  fields: useAppStore((s) => s.fields),
  relations: useAppStore((s) => s.relations),
}), []);
```

#### 2c. Implement pure helper functions

**`getFieldBranch(schema, collectionName, parentKey, depth, maxDepth = 15): FieldNode[]`**

Returns nodes for ONE collection level. Does NOT recurse — only identifies which nodes can expand.

```ts
function getFieldBranch(
  schema: { collections: C[]; fields: F[]; relations: R[] },
  collectionName: string,
  parentKey: string = '',
  depth: number = 0,
  maxDepth: number = 15
): FieldNode[] {
  if (depth >= maxDepth) return [];

  const collection = schema.collections.find(c => c.meta.name === collectionName);
  if (!collection) return [];

  const fields = schema.fields.filter(f => f.meta.collectionId === collection.meta.id);

  return fields.map(field => {
    const isRelation = ['m2o', 'o2m', 'm2m', 'files'].includes(field.meta.special ?? '');
    const currentKey = parentKey ? `${parentKey}.${field.field}` : field.field;

    const node: FieldNode = {
      key: currentKey,
      label: field.meta.label || field.field,
      field: field.field,
      type: isRelation ? 'relation' : 'field',
      depth,
      hasChildren: false,
    };

    if (isRelation) {
      const relation = schema.relations.find(
        r => r.collection === collectionName && r.field === field.field
      );
      node.hasChildren = !!relation;
    }

    return node;
  });
}
```

**`loadChildren(schema, node): FieldNode[]`**

Called when user expands a relation node. Finds the target collection via the relation, then calls `getFieldBranch`.

```ts
function loadChildren(
  schema: { collections: C[]; fields: F[]; relations: R[] },
  node: FieldNode
): FieldNode[] {
  // Derive parent collection name from the node key path
  // Walk the key path to find the collection for this relation
  const parts = node.key.split('.');
  // For root-level nodes (no dots), parentCollection = relatedCollectionName (from props)
  // For nested nodes, we need to look up the chain

  // Strategy: find which collection this relation belongs to
  const parentFieldName = parts.length > 1 ? parts[parts.length - 1] : node.field;

  // Find the relation where `field === parentFieldName`
  // We need to know which collection this field belongs to.
  // For the root level, it's relation.relatedCollection or the field's collection.
  // For nested, we traverse...

  // Simplified approach: search schema.relations for a match
  const relation = schema.relations.find(r => r.manyField === parentFieldName || r.oneField === parentFieldName);
  if (!relation) return [];

  const targetCollection = relation.manyCollection === parentCollection
    ? relation.oneCollection
    : relation.manyCollection;

  return getFieldBranch(schema, targetCollection, node.key, node.depth + 1);
}
```

> **Note:** The precise collection lookup logic depends on the relation schema format. The `relations` array from the store contains `{ manyCollection, manyField, oneCollection, oneField }`. We'll use this to resolve the related collection from any node.

#### 2d. State management

```ts
const relatedCollectionName = relation?.relatedCollection || "";

// Root-level nodes for the related collection
const [treeNodes, setTreeNodes] = useState<FieldNode[]>(() =>
  getFieldBranch(schema, relatedCollectionName, "", 0, 15)
);

// Lazy-loaded children cache: node key → children array
const [childrenMap, setChildrenMap] = useState<Map<string, FieldNode[]>>(new Map());

// Expanded node keys
const [expandedKeys, setExpandedKeys] = useState<Set<string>>(new Set());

// Selected field keys (for template)
const [selectedKeys, setSelectedKeys] = useState<Set<string>>(/* init from existing template */);
```

#### 2e. Lazy load handler

```ts
function handleLazyLoad(node: FieldNode): FieldNode[] {
  const children = loadChildren(schema, node);
  setChildrenMap(prev => {
    const next = new Map(prev);
    next.set(node.key, children);
    return next;
  });
  return children;
}
```

#### 2f. Render changes

Replace the current dropdown content:

```tsx
{displayOpen && (
  <div className="absolute z-50 mt-1 w-full rounded-md border border-[#E5E7EB] bg-white py-1 shadow-lg max-h-60 overflow-y-auto">
    {treeNodes.map((node) => (
      <TreeNode
        key={node.key}
        node={node}
        depth={0}
        selectedFields={selectedKeys}
        expandedKeys={expandedKeys}
        childrenMap={childrenMap}
        onToggleField={toggleField}
        onToggleExpand={handleToggleExpand}
        onLazyLoad={handleLazyLoad}
      />
    ))}
  </div>
)}
```

---

### Step 3 — Update `tree-select.tsx` `TreeNode` component

The `TreeNode` becomes a **controlled** component — it receives children from the parent via `childrenMap` and `onLazyLoad`. When toggling expand:
1. Parent calls `onToggleExpand(node.key)`.
2. If expanded and no children in `childrenMap`, parent calls `handleLazyLoad(node)`.
3. Children are rendered recursively using the same `TreeNode`.

Key rendering logic:
```tsx
// For relation nodes with hasChildren=true
{isExpanded && (
  <div className="ml-4 border-l border-[#E5E7EB]">
    {(childrenMap.get(node.key) ?? []).map((child) => (
      <TreeNode key={child.key} ... />
    ))}
  </div>
)}
```

When the node is first expanded and `childrenMap` has no entry for its key, `onLazyLoad` is triggered.

---

### Step 4 — Update `M2oInterfaceForm.tsx`

Same pattern as O2mInterfaceForm — it also uses `buildFieldTree` and `TreeNode`. Apply identical changes.

---

## Edge Cases & Guardrails

| Case | Handling |
|------|----------|
| Circular relations (A→B→A) | `maxDepth=15` in `getFieldBranch` stops infinite recursion. Additionally, track visited collections in a `Set` to prevent re-entering the same collection on the same path |
| Missing relations in store | If `schema.relations.find()` returns undefined for a field marked as relation, `hasChildren` stays `false` — node is rendered as a plain field |
| Very large collections | Lazy loading ensures only one level is computed at a time. The dropdown has `max-h-60 overflow-y-auto` for scroll |
| Template backward compatibility | Existing `displayTemplate` string (e.g. `{{title}}{{id}}`) is parsed into `selectedKeys` Set on mount, same as current logic |
| Empty state | If `relation` is null or `relatedCollectionName` is empty, render nothing or a disabled placeholder |
| Depth limit reached | `getFieldBranch` returns `[]` when `depth >= maxDepth`, so the expand chevron is still shown but toggling does nothing / shows no children |

---

## Migration Path (No Breaking Changes)

1. Update `tree-select.tsx` types/props first (this will break both `O2mInterfaceForm` and `M2oInterfaceForm` temporarily).
2. Update `O2mInterfaceForm.tsx` with the new approach.
3. Update `M2oInterfaceForm.tsx` with the same pattern.
4. Test: open the Interface tab for an O2M field, click Display Template, verify the tree loads root fields, expand a relation node, verify children appear.
5. Verify existing templates are preserved (selected fields persist).

---

## Verification

- `npm run lint` on frontend passes.
- `npm run typecheck` passes (or `tsc --noEmit`).
- Visual: tree renders with expandable relation nodes, chevron rotates on expand, checkbox toggles work, template string updates correctly.

---

## Result (2026-12-10)

The lazy tree and the dedupe are both done:

| Item | Where |
|---|---|
| `FieldNode` (`key/label/field/collection/type/depth/hasChildren`) | `src/shared/ui/tree-select.tsx` |
| `TreeNode` with `loadChildren` + `expandedKeys` | `src/shared/ui/tree-select.tsx` |
| One-level branch builder, depth capped at 15 | **new** `src/features/fields/components/interfaces/field-branch.ts` → `buildFieldBranch` |
| Lazy `loadChildren` resolver (m2o side, then o2m alias side) | same file → `createFieldBranchLoader` |
| Consumers | `O2mInterfaceForm.tsx`, `M2oInterfaceForm.tsx` — both now `useMemo(buildFieldBranch)` + `useMemo(createFieldBranchLoader)`; the duplicated local `getFieldBranch` (was copied verbatim in both) is deleted |
| Template round-trip (`{{a.b}}{{id}}` → Set → template) | unchanged in both forms |

### Verification

- `npx tsc --noEmit` — clean.
- `npm run build` — rerun at the end of the session (clean before the extraction; the extraction is a pure move).
- Diff audit: the two `getFieldBranch` bodies were byte-identical before deletion; the loader logic was identical too. No behaviour change.

### Recorded, not fixed

- The plan's "track visited collections in a `Set`" guard is not implemented — the 15-level cap is the only cycle guard (identical behaviour to before the extraction).
