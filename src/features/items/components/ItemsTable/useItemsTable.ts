"use client";

import { useEffect, useState } from "react";
import type { FieldResponse } from "@/lib/api/fields";

export interface UseItemsTableResult {
  /** Non-system fields in `sortOrder` order (includes hidden columns). */
  sortedFields: FieldResponse[];
  /** Per-field column visibility, keyed by `field.field`. */
  showColumns: Record<string, boolean>;
  /** `sortedFields` filtered by `showColumns` — the columns the table renders. */
  visibleFields: FieldResponse[];
  toggleColumn: (field: string) => void;
}

/**
 * Column visibility for the items table. Defaults come from `meta.hidden` and
 * are seeded once per field, so toggling a column survives refetches.
 */
export function useItemsTable(fields?: FieldResponse[]): UseItemsTableResult {
  const sortedFields = fields
    ? [...fields]
        .filter((f) => !f.meta.isSystem)
        .sort((a, b) => a.meta.sortOrder - b.meta.sortOrder)
    : [];

  const [showColumns, setShowColumns] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (!fields) return;
    const sorted = [...fields].sort((a, b) => a.meta.sortOrder - b.meta.sortOrder);
    setShowColumns((prev) => {
      const next = { ...prev };
      let changed = false;
      for (const f of sorted) {
        if (!(f.field in next)) {
          next[f.field] = !f.meta.hidden;
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [fields]);

  const visibleFields = sortedFields.filter((f) => showColumns[f.field]);

  const toggleColumn = (field: string) =>
    setShowColumns((prev) => ({ ...prev, [field]: !prev[field] }));

  return { sortedFields, showColumns, visibleFields, toggleColumn };
}
