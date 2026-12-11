"use client";

import { Download, File } from "lucide-react";
import type { FileInfo } from "@/lib/api/upload";
import { formatFileSize } from "@/shared/utils/format";

export default function FileCard({
  file,
  selected,
  onToggleSelect,
}: {
  file: FileInfo;
  selected: boolean;
  onToggleSelect: () => void;
}) {
  return (
    <div className="group relative aspect-square overflow-hidden rounded-lg border border-[#E5E7EB] bg-white">
      <div className="flex h-full items-center justify-center bg-[#F8FAFC]">
        {file.type?.startsWith("image/") ? (
          <img
            src={file.url}
            alt={file.filename_download}
            className="h-full w-full object-cover"
          />
        ) : (
          <File className="h-10 w-10 text-[#64748B]" />
        )}
      </div>
      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/60 to-transparent p-2 pt-6 opacity-0 transition-opacity group-hover:opacity-100">
        <p className="truncate text-xs font-medium text-white">
          {file.filename_download}
        </p>
        <p className="text-[10px] text-white/80">
          {file.width && file.height
            ? `${file.width}×${file.height} — `
            : ""}
          {formatFileSize(file.filesize)}
        </p>
      </div>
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
      <a
        href={file.url}
        target="_blank"
        rel="noopener noreferrer"
        className="absolute right-1 top-1 z-10 flex h-6 w-6 items-center justify-center rounded border border-white/80 bg-white/80 text-[#475569] opacity-0 shadow-sm transition-opacity hover:bg-white group-hover:opacity-100"
        title="Download"
      >
        <Download className="h-3 w-3" />
      </a>
    </div>
  );
}
