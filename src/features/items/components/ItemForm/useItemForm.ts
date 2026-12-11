"use client";

import { useState, useEffect, useRef, useMemo } from "react";
import { useParams, useRouter } from "next/navigation";
import { toast } from "sonner";
import { useAppStore } from "@/stores/appStore";
import { setLastCollectionCookie } from "@/lib/lastCollection";
import {
  useItem,
  useCreateItem,
  useUpdateItem,
  useDeleteItems,
} from "@/lib/query/hooks/items";
import { uploadFile, fetchFileInfo } from "@/lib/api/upload";
import type { FileInfo } from "@/lib/api/upload";
import { NUMBER_TYPES } from "@/shared/constants/fieldTypes";
import { buildItemPayload } from "./itemPayload";
import {
  findMissingRequired,
  isFormDirty,
  mapApiFieldError,
  REQUIRED_FIELD_MESSAGE,
} from "./validation";

/** Scroll the field into view and focus its first control (first invalid field). */
function focusField(fieldName: string) {
  if (typeof document === "undefined") return;
  requestAnimationFrame(() => {
    const wrapper = document.querySelector<HTMLElement>(
      `[data-field="${fieldName}"]`,
    );
    if (!wrapper) return;
    wrapper.scrollIntoView?.({ behavior: "smooth", block: "center" });
    const control = wrapper.querySelector<HTMLElement>(
      "input, textarea, select, button, [tabindex]",
    );
    (control ?? wrapper).focus?.({ preventScroll: true });
  });
}

export function useItemForm() {
  const params = useParams();
  const router = useRouter();
  const collectionName = params.collection as string;
  const itemId = params.id as string;
  const isCreate = itemId === "%2B";
  const { setLastAccessedCollection, collections, fields: allFields, initialized } = useAppStore();
  const [values, setValues] = useState<Record<string, unknown>>({});
  /** Snapshot of the loaded values, used for the unsaved-changes check. */
  const [initialValues, setInitialValues] = useState<Record<string, unknown>>(
    {},
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saved, setSaved] = useState(false);
  const [fileInfos, setFileInfos] = useState<Record<string, FileInfo>>({});
  const [filesFieldData, setFilesFieldData] = useState<
    Record<string, FileInfo[]>
  >({});
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploadingField, setUploadingField] = useState<string | null>(null);
  const [libraryPickerField, setLibraryPickerField] = useState<string | null>(
    null,
  );

  const collection = collections?.find((c) => c.meta.name === collectionName);
  const collectionId = collection?.meta.id;

  const fields = useMemo(
    () => allFields.filter((f) => f.meta.collectionId === collectionId),
    [allFields, collectionId],
  );
  const queryItemId = isCreate ? 0 : Number(itemId);
  const { data: itemData, isLoading: itemLoading } = useItem(
    collectionName,
    queryItemId,
  );

  const createItemMutation = useCreateItem(collectionName);
  const updateItemMutation = useUpdateItem(collectionName);
  const deleteItemsMutation = useDeleteItems(collectionName);

  useEffect(() => {
    if (isCreate) {
      const initial: Record<string, unknown> = {};
      for (const field of fields) {
        const raw = field.schema.defaultValue;
        if (raw != null) {
          initial[field.field] =
            field.type === "BOOLEAN"
              ? raw === "true"
              : NUMBER_TYPES.has(field.type)
                ? Number(raw)
                : raw;
        }
      }
      setValues(initial);
      setInitialValues(initial);
    }
  }, [isCreate, fields]);

  useEffect(() => {
    if (itemData) {
      const { id: _, ...rest } = itemData;
      setValues(rest);
      setInitialValues(rest);
    }
  }, [itemData]);

  const dirty = isFormDirty(initialValues, values, filesFieldData);

  // Warn on tab close/reload only while there is work that would be lost.
  useEffect(() => {
    if (!dirty || saved) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty, saved]);

  const imageFields = fields.filter((f) => f.meta.interface === "image");
  const filesFields = fields.filter((f) => f.meta.interface === "files");

  useEffect(() => {
    for (const field of imageFields) {
      const id = values[field.field];
      if (typeof id === "string" && id && !fileInfos[id]) {
        fetchFileInfo(id)
          .then((info) => {
            setFileInfos((prev) => ({ ...prev, [id]: info }));
          })
          .catch(() => {});
      }
    }
  }, [values, imageFields, fileInfos]);

  useEffect(() => {
    for (const field of filesFields) {
      const val = values[field.field];
      if (Array.isArray(val) && val.length > 0 && typeof val[0] === "string") {
        const ids = val as string[];
        const needFetch = ids.filter((id) => !fileInfos[id]);
        if (needFetch.length > 0) {
          Promise.all(
            needFetch.map((id) => fetchFileInfo(id).catch(() => null)),
          ).then((results) => {
            const valid = results.filter((r): r is FileInfo => r != null);
            if (valid.length > 0) {
              const infoMap: Record<string, FileInfo> = {};
              for (const info of valid) infoMap[info.id] = info;
              setFileInfos((prev) => ({ ...prev, ...infoMap }));
              setFilesFieldData((prev) => ({ ...prev, [field.field]: valid }));
            }
          });
        }
      }
    }
  }, [values, filesFields, fileInfos]);

  const clearFieldError = (fieldName: string) => {
    setErrors((prev) => {
      if (!(fieldName in prev)) return prev;
      const next = { ...prev };
      delete next[fieldName];
      return next;
    });
  };

  const handleUploadClick = (fieldName: string) => {
    const field = fields.find((f) => f.field === fieldName);
    const input = fileInputRef.current;
    if (!input) return;
    setUploadingField(fieldName);
    if (field?.meta.interface === "files") {
      input.multiple = true;
      input.accept = "*/*";
    } else {
      input.multiple = false;
      input.accept = "image/*";
    }
    input.click();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || !uploadingField) return;

    const field = fields.find((f) => f.field === uploadingField);
    const isMulti = field?.meta.interface === "files";

    const uploads = Array.from(files).map(async (file) => {
      try {
        return await uploadFile(file);
      } catch {
        return null;
      }
    });

    const results = (await Promise.all(uploads)).filter(
      (r): r is FileInfo => r != null,
    );

    if (isMulti) {
      setFilesFieldData((prev) => ({
        ...prev,
        [uploadingField]: [...(prev[uploadingField] || []), ...results],
      }));
    } else if (results.length > 0) {
      setValues((prev) => ({ ...prev, [uploadingField]: results[0].id }));
      setFileInfos((prev) => ({ ...prev, [results[0].id]: results[0] }));
    }

    if (results.length > 0) clearFieldError(uploadingField);
    e.target.value = "";
    setUploadingField(null);
  };

  const handleLibrarySelect = async (fieldName: string, fileId: string) => {
    clearFieldError(fieldName);
    const field = fields.find((f) => f.field === fieldName);
    if (field?.meta.interface === "files") {
      if (!fileInfos[fileId]) {
        try {
          const info = await fetchFileInfo(fileId);
          setFileInfos((prev) => ({ ...prev, [fileId]: info }));
          setFilesFieldData((prev) => ({
            ...prev,
            [fieldName]: [...(prev[fieldName] || []), info],
          }));
        } catch {
          /* failed */
        }
      } else {
        setFilesFieldData((prev) => ({
          ...prev,
          [fieldName]: [...(prev[fieldName] || []), fileInfos[fileId]],
        }));
      }
    } else {
      setValues((prev) => ({ ...prev, [fieldName]: fileId }));
      if (!fileInfos[fileId]) {
        try {
          const info = await fetchFileInfo(fileId);
          setFileInfos((prev) => ({ ...prev, [fileId]: info }));
        } catch {
          /* failed */
        }
      }
    }
    setLibraryPickerField(null);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();

    const missing = findMissingRequired(fields, values, filesFieldData);
    if (missing.length > 0) {
      setErrors(
        Object.fromEntries(missing.map((name) => [name, REQUIRED_FIELD_MESSAGE])),
      );
      toast.error("Fix the highlighted fields");
      focusField(missing[0]);
      return;
    }

    setErrors({});
    const payload = buildItemPayload(fields, values, filesFieldData);

    try {
      if (isCreate) {
        await createItemMutation.mutateAsync(payload);
        toast.success("Item created");
      } else {
        await updateItemMutation.mutateAsync({ id: Number(itemId), payload });
        toast.success("Item updated");
      }
      setSaved(true);
      setLastCollectionCookie(collectionName);
      setLastAccessedCollection(collectionName);
      router.push(`/admin/content/${collectionName}`);
    } catch (e) {
      const mapped = mapApiFieldError(
        e instanceof Error ? e.message : "",
        fields,
      );
      if (mapped.field) {
        setErrors((prev) => ({ ...prev, [mapped.field as string]: mapped.message }));
        focusField(mapped.field);
        toast.error("Fix the highlighted fields");
      } else {
        toast.error(e instanceof Error ? e.message : "Failed to save item");
      }
    }
  };

  const handleDelete = async () => {
    if (!confirm("Delete this item?")) return;
    try {
      await deleteItemsMutation.mutateAsync([Number(itemId)]);
      setSaved(true);
      toast.success("Item deleted");
      router.push(`/admin/content/${collectionName}`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to delete item");
    }
  };

  const handleBack = () => {
    if (dirty && !saved && !confirm("Discard unsaved changes?")) return;
    window.history.back();
  };

  const saving = createItemMutation.isPending || updateItemMutation.isPending;
  const needsValues =
    !isCreate && !!itemData && Object.keys(values).length === 0;
  const loading = !initialized || (!isCreate && itemLoading) || needsValues;

  const title = isCreate
    ? `New ${collectionName?.charAt(0).toUpperCase() + collectionName?.slice(1)}`
    : `Edit ${itemId}`;

  const sortedFields = [...fields]
    .filter((f) => !f.meta.isSystem)
    .sort((a, b) => (a.meta.sortOrder ?? 0) - (b.meta.sortOrder ?? 0));

  return {
    isCreate,
    collectionName,
    itemId,
    saving,
    loading,
    title,
    values,
    errors,
    dirty,
    fileInfos,
    filesFieldData,
    fileInputRef,
    libraryPickerField,
    sortedFields,
    handleUploadClick,
    handleFileChange,
    handleLibrarySelect,
    handleSave,
    handleDelete,
    handleBack,
    clearFieldError,
    setValues,
    setLibraryPickerField,
    setFileInfos,
    setFilesFieldData,
    fields,
  };
}
