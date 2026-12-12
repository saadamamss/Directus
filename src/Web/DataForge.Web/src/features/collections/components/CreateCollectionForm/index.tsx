"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Box, Check, X } from "lucide-react";
import { toast } from "sonner";
import { useCreateCollection } from "@/lib/query/hooks/collections";
import {
  COLLECTION_FORM_TABS,
  collectionFormSchema,
  type FormData,
  type TabId,
} from "./constants";
import SetupTab from "./tabs/SetupTab";
import OptionalFieldsTab from "./tabs/OptionalFieldsTab";

export default function CreateCollectionForm({
  onClose,
  onSuccess,
}: {
  onClose: () => void;
  onSuccess: () => void;
}) {
  const createMutation = useCreateCollection();
  const [submitting, setSubmitting] = useState(false);
  const [activeTab, setActiveTab] = useState<TabId>("setup");

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors, isValid },
  } = useForm<FormData>({
    resolver: zodResolver(collectionFormSchema),
    mode: "onChange",
    defaultValues: {
      name: "",
      singleton: false,
      primaryKey: "id",
      pkType: "auto-increment",
      status: false,
      sort: false,
      dateCreated: false,
      userCreated: false,
      dateUpdated: false,
      userUpdated: false,
    },
  });

  const pkType = watch("pkType");

  const onSubmit = async (data: FormData) => {
    setSubmitting(true);
    try {
      await createMutation.mutateAsync({
        collection: data.name,
        meta: {
          primaryKey: data.primaryKey,
          pkType: data.pkType,
        },
        schema: {
          status: data.status,
          sort: data.sort,
          dateCreated: data.dateCreated,
          userCreated: data.userCreated,
          dateUpdated: data.dateUpdated,
          userUpdated: data.userUpdated,
        },
      });
      toast.success(`Collection "${data.name}" created`);
      onSuccess();
    } catch (e) {
      const msg =
        e instanceof Error ? e.message : "Failed to create collection";
      toast.error(msg);
      setSubmitting(false);
    }
  };

  return (
    <div className="flex h-full flex-col">
      <div className="absolute left-0 top-[12px] -translate-x-[calc(100%+12px)] z-10 max-sm:hidden">
        <button
          type="button"
          onClick={onClose}
          className="flex h-8 w-8 items-center justify-center rounded-full bg-white border border-[#E5E7EB] text-[#6B7280] transition-colors hover:bg-[#F9FAFB] hover:text-[#111827]"
          aria-label="Close drawer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex flex-1 min-h-0">
        <nav className="w-[198px] shrink-0 bg-[#f0f4f9] border-r border-[#E5E7EB] flex flex-col p-[10px]">
          <div className="flex flex-col gap-1">
            {COLLECTION_FORM_TABS.map(({ id, label }) => (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`flex h-[32px] w-full items-center rounded-md px-3 text-[13px] font-semibold transition-colors ${
                  activeTab === id
                    ? "bg-[#E4EAF1] text-black"
                    : "text-[#6B7280] hover:bg-[#E5E7EB] hover:text-[#111827]"
                }`}
              >
                <span className="truncate">{label}</span>
              </button>
            ))}
          </div>
        </nav>

        <div className="flex flex-1 flex-col min-w-0">
          <div className="flex items-center justify-between border-b border-[#E5E7EB] px-6 py-4">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onClose}
                className="flex sm:hidden h-8 w-8 items-center justify-center rounded-full text-[#6B7280] transition-colors hover:bg-[#F9FAFB] hover:text-[#111827]"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
              <Box className="h-5 w-5 text-[#475569]" />
              <h2 className="text-[16px] font-bold leading-tight text-[#1E293B]">
                Creating New Collection
              </h2>
            </div>
            <button
              type="submit"
              disabled={!isValid || submitting}
              form="create-collection-form"
              className="flex h-[32px] w-[32px] items-center justify-center rounded-full bg-primary text-white transition-colors hover:bg-[#e04342] disabled:opacity-50"
            >
              <Check className="h-4 w-4" />
            </button>
          </div>

          <form id="create-collection-form" onSubmit={handleSubmit(onSubmit)} className="flex flex-1 flex-col">
            <div className="flex-1 overflow-y-auto px-6 py-6">
              {activeTab === "setup" && (
                <SetupTab
                  register={register}
                  errors={errors}
                  pkType={pkType}
                  setValue={setValue}
                />
              )}

              {activeTab === "optional" && <OptionalFieldsTab register={register} />}
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
