"use client";

import { X } from "lucide-react";

export default function NewFolderDialog({
  value,
  onChange,
  onCreate,
  onClose,
}: {
  value: string;
  onChange: (v: string) => void;
  onCreate: (name: string) => void;
  onClose: () => void;
}) {
  const name = value.trim();

  const create = () => {
    if (!name) return;
    onCreate(name);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div className="w-[360px] rounded-lg bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-[#E5E7EB] px-4 py-3">
          <h3 className="text-sm font-semibold text-[#111827]">New Folder</h3>
          <button
            type="button"
            onClick={onClose}
            className="flex h-7 w-7 items-center justify-center rounded-full text-[#6B7280] hover:bg-[#F1F5F9]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="px-4 py-4">
          <input
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder="Folder name..."
            className="w-full rounded-md border border-[#E5E7EB] px-3 py-2 text-sm outline-none focus:border-primary"
            autoFocus
            onKeyDown={(e) => {
              if (e.key === "Enter") create();
              if (e.key === "Escape") onClose();
            }}
          />
        </div>
        <div className="flex justify-end gap-2 border-t border-[#E5E7EB] px-4 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-[#E5E7EB] px-3 py-1.5 text-xs font-medium text-[#6B7280] transition-colors hover:bg-[#F1F5F9]"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={create}
            disabled={!name}
            className="rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#e04342]"
          >
            Create
          </button>
        </div>
      </div>
    </div>
  );
}
