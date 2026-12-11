"use client";

import type { UseFormRegister } from "react-hook-form";
import type { FormData } from "../constants";

export default function OptionalFieldsTab({
  register,
}: {
  register: UseFormRegister<FormData>;
}) {
  return (
    <div className="space-y-5">
      <p className="text-sm text-[#6B7280]">
        Configure system fields for your collection.
      </p>

      <div className="grid max-[770px]:grid-cols-1 grid-cols-2 gap-4">
        <div>
          <label className="mb-1.5 block text-sm font-medium text-[#111827]">Status</label>
          <label className="flex h-[54px] cursor-pointer items-center rounded-md border-2 border-[#E5E7EB] bg-white px-3 focus-within:border-primary">
            <input
              type="checkbox"
              {...register("status")}
              className="h-4 w-4 rounded border-[#E5E7EB] text-primary focus:ring-primary"
            />
            <span className="ml-2 text-sm text-[#6B7280]">status</span>
          </label>
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-medium text-[#111827]">Sort</label>
          <label className="flex h-[54px] cursor-pointer items-center rounded-md border-2 border-[#E5E7EB] bg-white px-3 focus-within:border-primary">
            <input
              type="checkbox"
              {...register("sort")}
              className="h-4 w-4 rounded border-[#E5E7EB] text-primary focus:ring-primary"
            />
            <span className="ml-2 text-sm text-[#6B7280]">sort</span>
          </label>
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-medium text-[#111827]">Created On</label>
          <label className="flex h-[54px] cursor-pointer items-center rounded-md border-2 border-[#E5E7EB] bg-white px-3 focus-within:border-primary">
            <input
              type="checkbox"
              {...register("dateCreated")}
              className="h-4 w-4 rounded border-[#E5E7EB] text-primary focus:ring-primary"
            />
            <span className="ml-2 text-sm text-[#6B7280]">created_at</span>
          </label>
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-medium text-[#111827]">Created By</label>
          <label className="flex h-[54px] cursor-pointer items-center rounded-md border-2 border-[#E5E7EB] bg-white px-3 focus-within:border-primary">
            <input
              type="checkbox"
              {...register("userCreated")}
              className="h-4 w-4 rounded border-[#E5E7EB] text-primary focus:ring-primary"
            />
            <span className="ml-2 text-sm text-[#6B7280]">created_by</span>
          </label>
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-medium text-[#111827]">Updated On</label>
          <label className="flex h-[54px] cursor-pointer items-center rounded-md border-2 border-[#E5E7EB] bg-white px-3 focus-within:border-primary">
            <input
              type="checkbox"
              {...register("dateUpdated")}
              className="h-4 w-4 rounded border-[#E5E7EB] text-primary focus:ring-primary"
            />
            <span className="ml-2 text-sm text-[#6B7280]">updated_at</span>
          </label>
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-medium text-[#111827]">Updated By</label>
          <label className="flex h-[54px] cursor-pointer items-center rounded-md border-2 border-[#E5E7EB] bg-white px-3 focus-within:border-primary">
            <input
              type="checkbox"
              {...register("userUpdated")}
              className="h-4 w-4 rounded border-[#E5E7EB] text-primary focus:ring-primary"
            />
            <span className="ml-2 text-sm text-[#6B7280]">updated_by</span>
          </label>
        </div>
      </div>
    </div>
  );
}
