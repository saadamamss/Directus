"use client";

import type { FieldErrors, UseFormRegister, UseFormSetValue } from "react-hook-form";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { FormData } from "../constants";

export default function SetupTab({
  register,
  errors,
  pkType,
  setValue,
}: {
  register: UseFormRegister<FormData>;
  errors: FieldErrors<FormData>;
  pkType: FormData["pkType"];
  setValue: UseFormSetValue<FormData>;
}) {
  return (
    <div className="space-y-5">
      <div className="flex items-start gap-3 rounded-md border border-[#dbeafe] bg-[#eff6ff] px-4 py-3">
        <svg className="mt-0.5 h-4 w-4 shrink-0 text-[#3b82f6]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
          <path strokeLinecap="round" strokeLinejoin="round" d="M13 16h-1v-4h-1m1-4h.01M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20z" />
        </svg>
        <p className="text-sm text-[#1e40af]">
          Name the collection and setup its unique &ldquo;key&rdquo; field.
        </p>
      </div>

      <div className="grid max-[770px]:grid-cols-1 grid-cols-2 gap-4">
        <div>
          <label htmlFor="col-name" className="mb-1.5 block text-sm font-medium text-[#111827]">
            Name <span className="text-primary">*</span>
          </label>
          <Input
            id="col-name"
            {...register("name")}
            placeholder="A unique table name..."
            className={errors.name ? "border-red-500" : ""}
          />
          {errors.name ? (
            <p className="mt-1 text-xs text-red-500">{errors.name.message}</p>
          ) : (
            <p className="mt-1 text-xs text-[#9CA3AF]">
              Collection names are case sensitive
            </p>
          )}
        </div>

        <div>
          <label htmlFor="col-singleton" className="mb-1.5 block text-sm font-medium text-[#111827]">
            Singleton
          </label>
          <label htmlFor="col-singleton" className="flex h-[54px] cursor-pointer items-center rounded-md border-2 border-[#E5E7EB] bg-white px-3 focus-within:border-primary">
            <input
              type="checkbox"
              id="col-singleton"
              {...register("singleton")}
              className="h-4 w-4 rounded border-[#E5E7EB] text-primary focus:ring-primary"
            />
            <span className="ml-2 text-sm text-[#6B7280]">Treat as single object</span>
          </label>
        </div>

        <div>
          <label htmlFor="col-pk" className="mb-1.5 block text-sm font-medium text-[#111827]">
            Primary Key Field
          </label>
          <Input id="col-pk" {...register("primaryKey")} placeholder="id" />
        </div>

        <div>
          <label htmlFor="col-pk-type" className="mb-1.5 block text-sm font-medium text-[#111827]">
            Type
          </label>
          <Select
            value={pkType}
            onValueChange={(v) => setValue("pkType", v as FormData["pkType"])}
          >
            <SelectTrigger id="col-pk-type" className="h-[54px] border-2 border-[#E5E7EB] bg-white text-sm">
              <SelectValue placeholder="Select key type" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="auto-increment">Auto Increment</SelectItem>
              <SelectItem value="uuid">UUID</SelectItem>
              <SelectItem value="string">String</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
    </div>
  );
}
