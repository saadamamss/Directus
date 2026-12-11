"use client";

import { Suspense } from "react";
import { Loader2 } from "lucide-react";
import FilesPageContent from "@/features/files/components/FilesPageContent";

export default function FilesPage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-full items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      }
    >
      <FilesPageContent />
    </Suspense>
  );
}
