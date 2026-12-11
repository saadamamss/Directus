import { Suspense } from "react";
import DataModelList from "@/features/collections/components/DataModelList";

export default function DataModelPage() {
  return (
    <Suspense fallback={<div className="flex flex-1" />}>
      <DataModelList />
    </Suspense>
  );
}
