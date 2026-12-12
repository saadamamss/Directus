"use client";

import { FolderOpen } from "lucide-react";
import type { FolderMeta } from "@/lib/api/folders";

export default function FolderTile({
  folder,
  selected,
  onOpen,
  onToggleSelect,
}: {
  folder: FolderMeta;
  selected: boolean;
  onOpen?: () => void;
  onToggleSelect: () => void;
}) {
  return (
    <div className="group relative aspect-square overflow-hidden rounded-lg border-2 border-[#E5E7EB] bg-[#F8FAFC] transition-colors hover:border-primary">
      <a
        href={`/admin/files?folder=${folder.id}`}
        onClick={onOpen}
        className="flex h-full flex-col items-center justify-center gap-2"
      >
        <FolderOpen className="h-10 w-10 text-[#64748B]" />
        <span className="max-w-[80%] truncate text-xs font-medium text-[#475569]">
          {folder.name}
        </span>
      </a>
      <div
        className={`absolute -left-12 -top-12 w-24 h-24 p-13 z-10 bg-[radial-gradient(rgba(0,0,0,0.15),rgba(0,0,0,0)_70%)] transition-opacity group-hover:opacity-100 ${selected ? "opacity-100" : "opacity-0"}`}
      >
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            onToggleSelect();
          }}
          className={`flex h-6 w-6 items-center justify-center rounded-full border-3 cursor-pointer transition-colors ${selected ? "border-primary bg-white shadow-md" : "border-white"}`}
        >
          <span className="text-[16px] font-bold text-primary leading-1">
            {selected ? "✓" : ""}
          </span>
        </button>
      </div>
    </div>
  );
}
