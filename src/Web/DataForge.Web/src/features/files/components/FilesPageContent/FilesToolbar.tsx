"use client";

import type { ChangeEvent, RefObject } from "react";
import {
  FolderOpen,
  Upload,
  Plus,
  Move,
  X,
  Trash2,
} from "lucide-react";
import PageHeader from "@/components/layout/PageHeader";
import type { FolderMeta } from "@/lib/api/folders";

export default function FilesToolbar({
  ancestors,
  fileInputRef,
  totalSelected,
  canMove,
  onMove,
  onDelete,
  onClearSelection,
  onNewFolder,
  onUpload,
}: {
  ancestors: FolderMeta[];
  fileInputRef: RefObject<HTMLInputElement>;
  totalSelected: number;
  canMove: boolean;
  onMove: () => void;
  onDelete: () => void;
  onClearSelection: () => void;
  onNewFolder: () => void;
  onUpload: (e: ChangeEvent<HTMLInputElement>) => void;
}) {
  return (
    <>
      <PageHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FolderOpen className="h-5 w-5 text-[#64748B]" />
            <h1 className="text-[16px] font-semibold text-[#111827]">
              Files Library
            </h1>
            {ancestors.length > 0 && (
              <nav className="ml-2 flex items-center gap-1 text-sm text-[#6B7280]">
                {ancestors.map((a, i) => (
                  <span key={a.id} className="flex items-center gap-1">
                    {i > 0 && <span className="text-[#9CA3AF]">/</span>}
                    <span>{a.name}</span>
                  </span>
                ))}
              </nav>
            )}
          </div>
          <div className="flex items-center gap-2">
            {totalSelected > 0 && (
              <>
                {canMove && (
                  <button
                    type="button"
                    onClick={onMove}
                    className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-white transition-colors hover:bg-[#e04342]"
                    title="Move selected"
                  >
                    <Move className="h-4 w-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={onDelete}
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-[#E5E7EB] bg-white text-red-500 transition-colors hover:bg-red-50"
                  title="Delete selected"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={onClearSelection}
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-[#E5E7EB] bg-white text-[#6B7280] transition-colors hover:bg-[#F1F5F9]"
                  title="Clear selection"
                >
                  <X className="h-4 w-4" />
                </button>
              </>
            )}
            <button
              type="button"
              onClick={onNewFolder}
              className="flex h-8 w-8 items-center justify-center rounded-full border border-[#E5E7EB] bg-white text-[#475569] transition-colors hover:bg-[#F1F5F9]"
              title="New Folder"
            >
              <Plus className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-white transition-colors hover:bg-[#e04342]"
              title="Upload"
            >
              <Upload className="h-4 w-4" />
            </button>
          </div>
        </div>
      </PageHeader>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={onUpload}
        className="hidden"
      />
    </>
  );
}
