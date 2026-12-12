"use client";

import type { FieldResponse } from "@/lib/api/fields";
import type { Item } from "@/lib/api/items";
import TableHeader from "./TableHeader";
import TableRow from "./TableRow";

interface ItemsTableProps {
  items: Item[];
  collectionName: string;
  visibleFields: FieldResponse[];
  sortedFields: FieldResponse[];
  showColumns: Record<string, boolean>;
  selectedIds: Set<number>;
  onToggle: (id: number) => void;
  onToggleAll: () => void;
  onToggleColumn: (field: string) => void;
}

export default function ItemsTable({
  items,
  collectionName,
  visibleFields,
  sortedFields,
  showColumns,
  selectedIds,
  onToggle,
  onToggleAll,
  onToggleColumn,
}: ItemsTableProps) {
  return (
    <table className="w-full">
      <TableHeader
        items={items}
        selectedIds={selectedIds}
        visibleFields={visibleFields}
        sortedFields={sortedFields}
        showColumns={showColumns}
        onToggleAll={onToggleAll}
        onToggleColumn={onToggleColumn}
      />
      <tbody>
        {items.map((item) => (
          <TableRow
            key={item.id}
            item={item}
            collectionName={collectionName}
            visibleFields={visibleFields}
            selected={selectedIds.has(item.id)}
            onToggle={onToggle}
          />
        ))}
      </tbody>
    </table>
  );
}
