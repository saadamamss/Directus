"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, ChevronUp, Plus, SlidersHorizontal, X } from "lucide-react";
import type { FieldResponse } from "@/lib/api/fields";
import type { RelationResponse } from "@/lib/api/relations";
import {
  EMPTY_FILTER_GROUP,
  hasValueOperator,
  isConditionComplete,
  newFilterCondition,
  type FilterCondition,
  type FilterGroup,
} from "./filter-model";
import type { FilterOperator } from "@/types/api";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useAppStore } from "@/stores/appStore";
import {
  OPERATOR_LABELS,
  buildFilterFieldOptions,
  findFieldOption,
  operatorsFor,
  type FilterFieldOption,
} from "./field-options";

interface Props {
  /** Fields of the current collection. */
  fields: FieldResponse[];
  /** Store snapshot of every collection's fields, used to expand relations. */
  allFields: FieldResponse[];
  relations: RelationResponse[];
  collectionName: string;
  tableName: string;
  /** Filters currently applied to the query. */
  applied: FilterGroup;
  onApply: (group: FilterGroup) => void;
  onClear: () => void;
}

const inputClass =
  "h-8 w-full rounded-md border border-[#E5E7EB] bg-white px-2 text-sm text-[#111827] " +
  "placeholder:text-[#9CA3AF] focus:border-primary focus:outline-none disabled:opacity-50";

interface OptionChange {
  field: string;
  kind: FilterCondition["kind"];
  valueKind: FilterCondition["valueKind"];
  relationField?: string;
  childField?: string;
  modifier?: "some" | "none";
  operator: FilterOperator;
}

/** Derive the defaults (operator list, value kind) for a newly chosen target. */
function optionPatch(
  condition: FilterCondition,
  key: string,
  options: FilterFieldOption[]
): OptionChange | null {
  const option = findFieldOption(options, key);
  if (!option) return null;

  const operators = operatorsFor(option.kind, option.valueKind);
  const operator = operators.includes(condition.operator) ? condition.operator : operators[0];

  return {
    field: key,
    kind: option.kind,
    valueKind: option.valueKind,
    relationField: option.relationField,
    childField: option.childField,
    modifier: option.kind === "relation" ? condition.modifier ?? "some" : undefined,
    operator,
  };
}

export default function FilterBar({
  fields,
  allFields,
  relations,
  collectionName,
  tableName,
  applied,
  onApply,
  onClear,
}: Props) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<FilterGroup>(applied);

  useEffect(() => {
    setDraft(applied);
  }, [applied]);

  const options = useMemo(
    () =>
      buildFilterFieldOptions({
        fields,
        allFields,
        relations,
        collectionName,
        tableName,
      }),
    [fields, allFields, relations, collectionName, tableName]
  );

  const appliedCount = applied.conditions.filter(isConditionComplete).length;

  // A restored URL may reference a field that no longer exists (or one that is
  // virtual). Drop those before they reach the API, which would answer 400.
  // Wait for the store snapshot so relation paths are not mistaken for unknown.
  const schemaReady = useAppStore((state) => state.initialized);
  const onApplyRef = useRef(onApply);
  onApplyRef.current = onApply;
  useEffect(() => {
    if (!schemaReady) return;
    const known = new Set(options.map((option) => option.key));
    const fieldNames = new Set(fields.map((field) => field.field));
    const valid = applied.conditions.filter((condition) => {
      if (known.has(condition.field)) return true;
      // Relation paths are built from the store snapshot, which can lag this
      // render. Keep them as long as their relation field still exists.
      const topLevel = condition.field.split(".")[0];
      return topLevel !== condition.field && fieldNames.has(topLevel);
    });
    if (valid.length === applied.conditions.length) return;
    onApplyRef.current({ ...applied, conditions: valid });
  }, [options, applied, schemaReady, fields]);
  const invalidCount = draft.conditions.filter(
    (condition) => condition.field !== "" && !isConditionComplete(condition)
  ).length;
  const selectableConditions = draft.conditions.filter(
    (condition) => condition.field !== "" && isConditionComplete(condition)
  );

  const updateCondition = (id: string, patch: Partial<FilterCondition>) => {
    setDraft((prev) => ({
      ...prev,
      conditions: prev.conditions.map((condition) =>
        condition.id === id ? { ...condition, ...patch } : condition
      ),
    }));
  };

  const addCondition = () => {
    setDraft((prev) => ({
      ...prev,
      conditions: [...prev.conditions, newFilterCondition()],
    }));
    setOpen(true);
  };

  const removeCondition = (id: string) => {
    setDraft((prev) => ({
      ...prev,
      conditions: prev.conditions.filter((condition) => condition.id !== id),
    }));
  };

  const clearAll = () => {
    setDraft(EMPTY_FILTER_GROUP);
    onClear();
  };

  const apply = () => {
    onApply({ logic: draft.logic, conditions: selectableConditions });
    setOpen(false);
  };

  return (
    <div className="border-b border-[#f0f4f9]">
      <div className="flex items-center gap-2 py-2">
        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          className="flex h-8 items-center gap-2 rounded-full border border-[#E5E7EB] bg-white px-3 text-sm font-medium text-[#475569] transition-colors hover:bg-[#F9FAFB]"
          aria-expanded={open}
        >
          <SlidersHorizontal className="h-3.5 w-3.5" />
          Filters
          {appliedCount > 0 && (
            <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold text-white">
              {appliedCount}
            </span>
          )}
          {open ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
        </button>

        <button
          type="button"
          onClick={addCondition}
          className="flex h-8 items-center gap-1 rounded-full px-2 text-xs font-medium text-[#6B7280] transition-colors hover:bg-[#F9FAFB] hover:text-[#111827]"
        >
          <Plus className="h-3.5 w-3.5" />
          Add filter
        </button>

        {appliedCount > 0 && (
          <button
            type="button"
            onClick={clearAll}
            className="ml-auto text-xs font-medium text-[#6B7280] underline-offset-2 hover:text-primary hover:underline"
          >
            Clear all
          </button>
        )}
      </div>

      {open && (
        <div className="mb-3 space-y-3 rounded-lg border border-[#E5E7EB] bg-[#FCFDFE] p-3">
          {draft.conditions.length === 0 ? (
            <p className="text-sm text-[#9CA3AF]">
              No filters yet. Add a condition to narrow this list.
            </p>
          ) : (
            <>
              <div className="flex items-center gap-1 text-xs text-[#6B7280]">
                <span>Match</span>
                <div className="inline-flex overflow-hidden rounded-md border border-[#E5E7EB] bg-white">
                  {(["and", "or"] as const).map((logic) => (
                    <button
                      key={logic}
                      type="button"
                      onClick={() => setDraft((prev) => ({ ...prev, logic }))}
                      className={`px-2.5 py-1 text-xs font-medium transition-colors ${
                        draft.logic === logic
                          ? "bg-[#111827] text-white"
                          : "text-[#6B7280] hover:bg-[#F9FAFB]"
                      }`}
                    >
                      {logic === "and" ? "all" : "any"}
                    </button>
                  ))}
                </div>
                <span>of the conditions</span>
              </div>

              <div className="space-y-2">
                {draft.conditions.map((condition) => (
                  <FilterRow
                    key={condition.id}
                    condition={condition}
                    options={options}
                    onChange={(patch) => updateCondition(condition.id, patch)}
                    onRemove={() => removeCondition(condition.id)}
                  />
                ))}
              </div>
            </>
          )}

          <div className="flex items-center justify-between gap-2 pt-1">
            <div className="text-xs text-[#9CA3AF]">
              {invalidCount > 0
                ? `${invalidCount} condition${invalidCount === 1 ? " still needs" : "s still need"} a value.`
                : "Filters are sent to the API as nested JSON."}
            </div>
            <div className="flex items-center gap-2">
              {draft.conditions.length > 0 && (
                <button
                  type="button"
                  onClick={clearAll}
                  className="h-8 rounded-md border border-[#E5E7EB] bg-white px-3 text-sm font-medium text-[#6B7280] transition-colors hover:bg-[#F9FAFB]"
                >
                  Clear all
                </button>
              )}
              <button
                type="button"
                onClick={apply}
                disabled={invalidCount > 0}
                className="h-8 rounded-md bg-primary px-4 text-sm font-medium text-white transition-colors hover:bg-[#e04342] disabled:cursor-not-allowed disabled:opacity-50"
              >
                Apply filters
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

interface RowProps {
  condition: FilterCondition;
  options: FilterFieldOption[];
  onChange: (patch: Partial<FilterCondition>) => void;
  onRemove: () => void;
}

function FilterRow({ condition, options, onChange, onRemove }: RowProps) {
  const option = findFieldOption(options, condition.field);
  const operators = option ? operatorsFor(option.kind, option.valueKind) : [];
  const needsValue = hasValueOperator(condition.operator);

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="min-w-[180px] flex-1">
        <Select
          value={condition.field || undefined}
          onValueChange={(key) => {
            const patch = optionPatch(condition, key, options);
            if (!patch) return;
            // Changing the target invalidates any typed value.
            onChange({ ...patch, value: "", valueTo: undefined });
          }}
        >
          <SelectTrigger className="h-8 px-2 text-sm">
            <SelectValue placeholder="Choose a field" />
          </SelectTrigger>
          <SelectContent>
            {options.map((item) => (
              <SelectItem key={item.key} value={item.key}>
                {item.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="w-[150px]">
        <Select
          value={condition.operator}
          onValueChange={(operator) =>
            onChange({
              operator: operator as FilterOperator,
              value: "",
              valueTo: undefined,
            })
          }
          disabled={!option}
        >
          <SelectTrigger className="h-8 px-2 text-sm">
            <SelectValue placeholder="Operator" />
          </SelectTrigger>
          <SelectContent>
            {operators.map((operator) => (
              <SelectItem key={operator} value={operator}>
                {OPERATOR_LABELS[operator]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {condition.kind === "relation" && (
        <div className="w-[110px]">
          <Select
            value={condition.modifier ?? "some"}
            onValueChange={(modifier) =>
              onChange({ modifier: modifier === "none" ? "none" : "some" })
            }
          >
            <SelectTrigger className="h-8 px-2 text-sm">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="some">has some</SelectItem>
              <SelectItem value="none">has none</SelectItem>
            </SelectContent>
          </Select>
        </div>
      )}

      <div className="min-w-[160px] flex-1">
        {!needsValue ? (
          <span className="flex h-8 items-center px-2 text-sm text-[#9CA3AF]">—</span>
        ) : condition.operator === "_between" ? (
          <div className="flex items-center gap-1">
            <input
              type={condition.valueKind === "date" ? "date" : "number"}
              value={condition.value}
              onChange={(event) => onChange({ value: event.target.value })}
              placeholder="From"
              className={inputClass}
              aria-label="From value"
            />
            <span className="text-xs text-[#9CA3AF]">to</span>
            <input
              type={condition.valueKind === "date" ? "date" : "number"}
              value={condition.valueTo ?? ""}
              onChange={(event) => onChange({ valueTo: event.target.value })}
              placeholder="To"
              className={inputClass}
              aria-label="To value"
            />
          </div>
        ) : condition.valueKind === "boolean" ? (
          <Select
            value={condition.value || undefined}
            onValueChange={(value) => onChange({ value })}
          >
            <SelectTrigger className="h-8 px-2 text-sm">
              <SelectValue placeholder="true / false" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="true">true</SelectItem>
              <SelectItem value="false">false</SelectItem>
            </SelectContent>
          </Select>
        ) : (
          <input
            type={
              condition.valueKind === "date" &&
              condition.operator !== "_in" &&
              condition.operator !== "_nin"
                ? "date"
                : condition.valueKind === "number" &&
                  condition.operator !== "_in" &&
                  condition.operator !== "_nin"
                ? "number"
                : "text"
            }
            value={condition.value}
            onChange={(event) => onChange({ value: event.target.value })}
            placeholder={
              condition.operator === "_in" || condition.operator === "_nin"
                ? "value1, value2"
                : "Value"
            }
            className={inputClass}
            aria-label="Filter value"
          />
        )}
      </div>

      <button
        type="button"
        onClick={onRemove}
        className="flex h-8 w-8 items-center justify-center rounded-md text-[#9CA3AF] transition-colors hover:bg-[#F1F5F9] hover:text-red-500"
        aria-label="Remove filter"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
