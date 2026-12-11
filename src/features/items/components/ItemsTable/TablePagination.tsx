"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";

interface TablePaginationProps {
  total: number;
  totalPages: number;
  page: number;
  onPageChange: (page: number) => void;
}

/** Renders nothing for a single page — the table alone is enough there. */
export default function TablePagination({
  total,
  totalPages,
  page,
  onPageChange,
}: TablePaginationProps) {
  if (totalPages <= 1) return null;

  return (
    <div className="flex items-center justify-between border-t border-[#f0f4f9] px-3 py-3">
      <span className="text-sm text-[#6B7280]">
        {total} item{total !== 1 ? "s" : ""}
      </span>
      <div className="flex items-center gap-2">
        <button
          onClick={() => onPageChange(Math.max(1, page - 1))}
          disabled={page <= 1}
          className="flex h-8 w-8 items-center justify-center rounded text-[#6B7280] transition-colors hover:bg-[#F9FAFB] disabled:opacity-30"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <span className="text-sm text-[#6B7280]">
          Page {page} of {totalPages}
        </span>
        <button
          onClick={() => onPageChange(Math.min(totalPages, page + 1))}
          disabled={page >= totalPages}
          className="flex h-8 w-8 items-center justify-center rounded text-[#6B7280] transition-colors hover:bg-[#F9FAFB] disabled:opacity-30"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
