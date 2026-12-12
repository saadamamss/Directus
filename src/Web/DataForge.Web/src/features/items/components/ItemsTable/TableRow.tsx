"use client";

import { useRouter } from "next/navigation";
import type { FieldResponse } from "@/lib/api/fields";
import type { Item } from "@/lib/api/items";

interface TableRowProps {
  item: Item;
  collectionName: string;
  visibleFields: FieldResponse[];
  selected: boolean;
  onToggle: (id: number) => void;
}

export default function TableRow({
  item,
  collectionName,
  visibleFields,
  selected,
  onToggle,
}: TableRowProps) {
  const router = useRouter();

  return (
    <tr
      onClick={() => router.push(`/admin/content/${collectionName}/${item.id}`)}
      className={`group cursor-pointer border-b-[3px] border-[#f0f4f9] hover:bg-[#F9FAFB] ${
        selected ? "bg-[#F9FAFB]" : ""
      }`}
    >
      <td className="h-[45px] px-3" onClick={(e) => e.stopPropagation()}>
        <input
          type="checkbox"
          className={`h-4 w-4 rounded border-2 border-[#a2b5cd] transition-opacity ${
            selected ? "opacity-100" : "opacity-0 group-hover:opacity-100"
          }`}
          checked={selected}
          onChange={() => onToggle(item.id)}
        />
      </td>
      {visibleFields.map((f) => (
        <td key={f.field} className="h-[45px] max-w-[200px] px-3">
          <div className="overflow-hidden text-ellipsis whitespace-nowrap text-sm text-[#4f5464]">
            {String(item[f.field] ?? "")}
          </div>
        </td>
      ))}
      <td className="h-[45px] px-3" />
    </tr>
  );
}
