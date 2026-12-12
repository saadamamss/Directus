"use client";

import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import type { FieldResponse } from "@/lib/api/fields";
import type { Item } from "@/lib/api/items";

interface TableHeaderProps {
  items: Item[];
  selectedIds: Set<number>;
  visibleFields: FieldResponse[];
  sortedFields: FieldResponse[];
  showColumns: Record<string, boolean>;
  onToggleAll: () => void;
  onToggleColumn: (field: string) => void;
}

export default function TableHeader({
  items,
  selectedIds,
  visibleFields,
  sortedFields,
  showColumns,
  onToggleAll,
  onToggleColumn,
}: TableHeaderProps) {
  // Menu open state is local to the header.
  const [columnMenuOpen, setColumnMenuOpen] = useState(false);

  const allSelected = selectedIds.size === items.length && items.length > 0;

  return (
    <thead className="sticky top-0 bg-white group">
      <tr className="border-b-[3px] border-[#f0f4f9]">
        <th className="h-[45px] w-10 px-3">
          <input
            type="checkbox"
            className={`h-4 w-4 rounded border-2 border-[#a2b5cd] transition-opacity ${
              allSelected ? "opacity-100" : "opacity-0 group-hover:opacity-100"
            }`}
            checked={allSelected}
            onChange={onToggleAll}
          />
        </th>
        {visibleFields.map((f, i) => (
          <th
            key={f.field}
            className="relative h-[45px] px-3 text-left text-xs font-semibold uppercase tracking-wider text-[#111827]"
          >
            {f.meta.label || f.field}
            {i < visibleFields.length - 1 && (
              <span className="absolute right-0 top-1/2 h-[20px] w-[3px] -translate-y-1/2 bg-[#f0f4f9]" />
            )}
          </th>
        ))}
        <th className="h-[45px] w-10 px-3">
          <div className="relative">
            <button
              onClick={() => setColumnMenuOpen(!columnMenuOpen)}
              className="flex h-6 w-6 items-center justify-center rounded text-[#6B7280] transition-colors hover:bg-[#F9FAFB] hover:text-[#111827]"
              aria-label="Toggle columns"
            >
              <Eye className="h-3.5 w-3.5" />
            </button>
            {columnMenuOpen && (
              <div className="absolute right-0 top-full z-10 mt-1 w-48 rounded-md border border-[#E5E7EB] bg-white py-1 shadow-lg">
                <div className="px-3 py-2 text-xs font-semibold uppercase tracking-wider text-[#9CA3AF]">
                  Show Columns
                </div>
                {sortedFields.map((f) => (
                  <button
                    key={f.field}
                    onClick={() => onToggleColumn(f.field)}
                    className="flex w-full items-center gap-2 px-3 py-1.5 text-sm text-[#6B7280] transition-colors hover:bg-[#F9FAFB] hover:text-[#111827]"
                  >
                    {showColumns[f.field] ? (
                      <Eye className="h-3.5 w-3.5" />
                    ) : (
                      <EyeOff className="h-3.5 w-3.5" />
                    )}
                    <span>{f.meta.label || f.field}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </th>
      </tr>
    </thead>
  );
}
