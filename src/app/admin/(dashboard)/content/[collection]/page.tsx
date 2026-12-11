"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useParams } from "next/navigation";
import PageHeader from "@/components/layout/PageHeader";
import { Box, Plus, Search, Trash2, Loader2 } from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";
import { setLastCollectionCookie } from "@/lib/lastCollection";
import { useAppStore } from "@/stores/appStore";
import { useFields } from "@/lib/query/hooks/fields";
import { useItems, useDeleteItems } from "@/lib/query/hooks/items";
import {
  EMPTY_FILTER_GROUP,
  decodeFiltersParam,
  encodeFiltersParam,
  isConditionComplete,
  serializeFilters,
  type FilterGroup,
} from "@/features/items/components/filters/filter-model";
import type { Item } from "@/lib/api/items";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import FilterBar from "@/features/items/components/filters/FilterBar";
import ItemsTable from "@/features/items/components/ItemsTable/ItemsTable";
import TablePagination from "@/features/items/components/ItemsTable/TablePagination";
import { useItemsTable } from "@/features/items/components/ItemsTable/useItemsTable";

export default function CollectionContentPage() {
  const params = useParams();
  const collectionName = params.collection as string;

  const { setLastAccessedCollection } = useAppStore();
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [page, setPage] = useState(1);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [filterGroup, setFilterGroup] = useState<FilterGroup>(EMPTY_FILTER_GROUP);
  const hydratedFilters = useRef(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    if (collectionName) {
      setLastCollectionCookie(collectionName);
      setLastAccessedCollection(collectionName);
    }
  }, [collectionName, setLastAccessedCollection]);

  // Restore filters from `?filters=` (refresh, direct link, back/forward).
  useEffect(() => {
    const readFromUrl = () => {
      const raw = new URLSearchParams(window.location.search).get("filters");
      setFilterGroup(decodeFiltersParam(raw) ?? EMPTY_FILTER_GROUP);
    };
    readFromUrl();
    hydratedFilters.current = true;
    window.addEventListener("popstate", readFromUrl);
    return () => window.removeEventListener("popstate", readFromUrl);
  }, []);

  const { collections, fields: allFields, relations } = useAppStore();
  const collection = collections?.find((c) => c.meta.name === collectionName);
  const collectionId = collection?.meta.id;
  const tableName = collection?.meta.tableName ?? collectionName;

  const { data: fields } = useFields(collectionId);
  const { sortedFields, showColumns, visibleFields, toggleColumn } =
    useItemsTable(fields);

  const filterString = useMemo(() => serializeFilters(filterGroup), [filterGroup]);
  const activeFilterCount = filterGroup.conditions.filter(isConditionComplete).length;

  const { data: itemsData, isLoading, isFetching } = useItems(collectionName, {
    page,
    limit: 15,
    search: debouncedSearch || undefined,
    filter: filterString,
  });

  const items: Item[] = itemsData?.items ?? [];
  const total = itemsData?.total ?? 0;
  const totalPages = itemsData?.totalPages ?? 1;

  const deleteItemsMutation = useDeleteItems(collectionName);

  const toggleSelect = (id: number) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (selectedIds.size === items.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(items.map((item) => item.id)));
    }
  };

  const handleDelete = async () => {
    setConfirmOpen(true);
  };

  const confirmDelete = async () => {
    try {
      await deleteItemsMutation.mutateAsync(Array.from(selectedIds));
      toast.success(`${selectedIds.size} item(s) deleted`);
      setSelectedIds(new Set());
      setConfirmOpen(false);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to delete items");
      setConfirmOpen(false);
    }
  };

  const loading = isLoading && items.length === 0;

  const noFields = fields && fields.length === 0;

  /** Applied filters + URL stay in sync through this single entry point. */
  const commitFilters = (group: FilterGroup) => {
    setFilterGroup(group);
    setPage(1);

    if (!hydratedFilters.current) return;
    const params = new URLSearchParams(window.location.search);
    const encoded = encodeFiltersParam(group);
    if (encoded) params.set("filters", encoded);
    else params.delete("filters");
    const query = params.toString();
    window.history.replaceState(
      null,
      "",
      `${window.location.pathname}${query ? `?${query}` : ""}`
    );
  };

  const clearSearchAndFilters = () => {
    setSearch("");
    setDebouncedSearch("");
    commitFilters(EMPTY_FILTER_GROUP);
  };

  const hasActiveQuery = activeFilterCount > 0 || debouncedSearch.trim().length > 0;

  return (
    <>
      <PageHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="rounded-full bg-[#E4EAF1] p-2">
              <Box className="h-4 w-4 text-[#6B7280]" />
            </span>
            <div>
              <span className="block text-xs font-bold leading-3 text-[#a2b5cd]">
                Content
              </span>
              <h1 className="text-[16px] font-semibold text-[#111827]">
                {collectionName?.charAt(0).toUpperCase() +
                  collectionName?.slice(1)}
              </h1>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#9CA3AF]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search items..."
                className="h-[32px] w-[200px] rounded-full border border-[#E5E7EB] bg-white pl-9 pr-4 text-sm text-[#111827] placeholder:text-[#9CA3AF] focus:border-primary focus:outline-none"
              />
            </div>
            {selectedIds.size > 0 && (
              <button
                onClick={handleDelete}
                disabled={deleteItemsMutation.isPending}
                className="flex h-[32px] w-[32px] items-center justify-center rounded-full bg-red-500 text-white transition-colors hover:bg-red-600 disabled:opacity-50"
                aria-label="Delete selected"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
            <Link
              href={`/admin/content/${collectionName}/+`}
              className="flex h-[32px] w-[32px] items-center justify-center rounded-full bg-primary text-white transition-colors hover:bg-[#e04342]"
              aria-label="Add Item"
            >
              <Plus className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </PageHeader>

      <div className="flex flex-1 flex-col bg-white px-4">
        {!noFields && fields && (
          <FilterBar
            fields={fields}
            allFields={allFields}
            relations={relations}
            collectionName={collectionName}
            tableName={tableName}
            applied={filterGroup}
            onApply={commitFilters}
            onClear={() => commitFilters(EMPTY_FILTER_GROUP)}
          />
        )}

        {loading ? (
          <div className="flex flex-1 items-center justify-center">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        ) : noFields ? (
          <div className="flex flex-1 items-center justify-center">
            <div className="flex flex-col items-center text-center">
              <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-[#F9FAFB]">
                <Box className="h-8 w-8 text-[#9CA3AF]" />
              </div>
              <h2 className="mb-2 text-xl font-semibold text-[#111827]">
                No Fields Defined
              </h2>
              <p className="mb-6 max-w-sm text-sm text-[#6B7280]">
                This collection has no fields. Add fields in the settings to
                start adding items.
              </p>
            </div>
          </div>
        ) : items.length === 0 && fields && hasActiveQuery ? (
          <div className="flex flex-1 items-center justify-center">
            <div className="flex flex-col items-center text-center">
              <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-[#F9FAFB]">
                <Search className="h-8 w-8 text-[#9CA3AF]" />
              </div>
              <h2 className="mb-2 text-xl font-semibold text-[#111827]">
                No items match these filters
              </h2>
              <p className="mb-6 max-w-sm text-sm text-[#6B7280]">
                {activeFilterCount > 0
                  ? `${activeFilterCount} filter${activeFilterCount === 1 ? "" : "s"} active`
                  : "No items match your search"}
                {debouncedSearch.trim() && activeFilterCount > 0
                  ? ` and search “${debouncedSearch.trim()}”`
                  : ""}
                . Try loosening a condition.
              </p>
              <button
                onClick={clearSearchAndFilters}
                className="flex h-[40px] items-center gap-2 rounded-md border border-[#E5E7EB] bg-white px-6 text-sm font-medium text-[#111827] transition-colors hover:bg-[#F9FAFB]"
              >
                Clear filters
              </button>
            </div>
          </div>
        ) : items.length === 0 && fields ? (
          <div className="flex flex-1 items-center justify-center">
            <div className="flex flex-col items-center text-center">
              <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-[#F9FAFB]">
                <Box className="h-8 w-8 text-[#9CA3AF]" />
              </div>
              <h2 className="mb-2 text-xl font-semibold text-[#111827]">
                No Items
              </h2>
              <p className="mb-6 max-w-sm text-sm text-[#6B7280]">
                Add your first item to this collection.
              </p>
              <Link
                href={`/admin/content/${collectionName}/+`}
                className="flex h-[40px] items-center gap-2 rounded-md bg-primary px-6 text-sm font-medium text-white transition-colors hover:bg-[#e04342]"
              >
                Add Item
              </Link>
            </div>
          </div>
        ) : (
          <div className="flex flex-col">
            <ItemsTable
              items={items}
              collectionName={collectionName}
              visibleFields={visibleFields}
              sortedFields={sortedFields}
              showColumns={showColumns}
              selectedIds={selectedIds}
              onToggle={toggleSelect}
              onToggleAll={toggleSelectAll}
              onToggleColumn={toggleColumn}
            />

            <TablePagination
              total={total}
              totalPages={totalPages}
              page={page}
              onPageChange={setPage}
            />

            {isFetching && !isLoading && (
              <div className="flex items-center justify-center py-2">
                <Loader2 className="h-4 w-4 animate-spin text-primary" />
              </div>
            )}
          </div>
        )}
      </div>

      <ConfirmDialog
        open={confirmOpen}
        onConfirm={confirmDelete}
        onCancel={() => setConfirmOpen(false)}
        title="Delete items"
        message={`Are you sure you want to delete ${selectedIds.size} item(s)? This action cannot be undone.`}
        isLoading={deleteItemsMutation.isPending}
      />
    </>
  );
}
