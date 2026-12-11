"use client";

import { useState, useEffect } from "react";
import { FolderOpen, Folder, Loader2, X } from "lucide-react";
import { fetchFolderTree, type FolderMeta } from "@/lib/api/folders";

export default function MoveFilesDialog({
  currentFolderId,
  onSelect,
  selectedFolderId,
  onConfirm,
  onClose,
}: {
  currentFolderId: string | null;
  onSelect: (folderId: string | null) => void;
  selectedFolderId: string | null;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const [tree, setTree] = useState<FolderMeta[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchFolderTree()
      .then(setTree)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div className="w-[360px] rounded-lg bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-[#E5E7EB] px-4 py-3">
          <h3 className="text-sm font-semibold text-[#111827]">
            Move to folder
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="flex h-7 w-7 items-center justify-center rounded-full text-[#6B7280] hover:bg-[#F1F5F9]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="max-h-[300px] overflow-y-auto p-2">
          {loading ? (
            <div className="flex justify-center py-8">
              <Loader2 className="h-5 w-5 animate-spin text-primary" />
            </div>
          ) : (
            <div className="flex flex-col gap-0.5">
              <button
                type="button"
                onClick={() => onSelect(null)}
                className={`flex h-[32px] w-full items-center gap-2 rounded-md px-3 text-[13px] transition-colors ${
                  selectedFolderId === null
                    ? "bg-[#E4EAF1] text-black"
                    : "text-[#6B7280] hover:bg-[#E5E7EB]"
                }`}
              >
                <FolderOpen className="h-4 w-4 text-[#64748B]" />
                <span className="font-semibold">Root</span>
              </button>
              {tree.map((folder) => (
                <MoveFolderItem
                  key={folder.id}
                  folder={folder}
                  depth={0}
                  selectedFolderId={selectedFolderId}
                  currentFolderId={currentFolderId}
                  onSelect={onSelect}
                />
              ))}
            </div>
          )}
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
            onClick={onConfirm}
            className="rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#e04342]"
          >
            Move
          </button>
        </div>
      </div>
    </div>
  );
}

function MoveFolderItem({
  folder,
  depth,
  selectedFolderId,
  currentFolderId,
  onSelect,
}: {
  folder: FolderMeta;
  depth: number;
  selectedFolderId: string | null;
  currentFolderId: string | null;
  onSelect: (folderId: string | null) => void;
}) {
  const [expanded, setExpanded] = useState(true);
  const hasChildren = folder.children && folder.children.length > 0;
  const disabled = folder.id === currentFolderId;

  return (
    <div>
      <div
        className={`flex h-[32px] w-full items-center gap-0 rounded-md px-0 text-[13px] transition-colors ${
          selectedFolderId === folder.id
            ? "bg-[#E4EAF1] text-black"
            : "text-[#6B7280] hover:bg-[#E5E7EB]"
        } ${disabled ? "opacity-40" : ""}`}
        style={{ paddingLeft: `${12 + depth * 16}px` }}
      >
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="flex h-full w-5 shrink-0 items-center justify-center"
        >
          {hasChildren ? (
            <svg
              className={`h-3 w-3 text-[#9CA3AF] transition-transform ${
                expanded ? "rotate-90" : ""
              }`}
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path d="m9 18 6-6-6-6" />
            </svg>
          ) : null}
        </button>
        <button
          type="button"
          onClick={() => !disabled && onSelect(folder.id)}
          className="flex h-full flex-1 items-center gap-1.5"
          disabled={disabled}
        >
          <Folder className="h-4 w-4 shrink-0 text-[#64748B]" />
          <span className="truncate font-semibold">{folder.name}</span>
        </button>
      </div>
      {expanded && hasChildren && (
        <div>
          {folder.children.map((child) => (
            <MoveFolderItem
              key={child.id}
              folder={child}
              depth={depth + 1}
              selectedFolderId={selectedFolderId}
              currentFolderId={currentFolderId}
              onSelect={onSelect}
            />
          ))}
        </div>
      )}
    </div>
  );
}
