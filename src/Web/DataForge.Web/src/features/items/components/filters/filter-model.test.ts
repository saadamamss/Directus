import { describe, expect, it } from "vitest";
import {
  ARRAY_OPERATORS,
  NO_VALUE_OPERATORS,
  buildFilterObject,
  decodeFiltersParam,
  encodeFiltersParam,
  hasValueOperator,
  isConditionComplete,
  serializeFilters,
} from "./filter-model";
import type { FilterCondition, FilterGroup } from "./filter-model";

function condition(overrides: Partial<FilterCondition> = {}): FilterCondition {
  return {
    id: "fc_test",
    field: "title",
    operator: "_eq",
    value: "Hello",
    valueKind: "string",
    kind: "column",
    ...overrides,
  };
}

function group(conditions: FilterCondition[], logic: FilterGroup["logic"] = "and"): FilterGroup {
  return { logic, conditions };
}

function parseSerialized(filterGroup: FilterGroup): unknown {
  const raw = serializeFilters(filterGroup);
  expect(raw).toBeTypeOf("string");
  return JSON.parse(raw as string);
}

function stripIds(filterGroup: FilterGroup | null) {
  return filterGroup?.conditions.map(({ id: _id, ...rest }) => rest);
}

describe("serializeFilters — scalar conditions", () => {
  it("serializes one condition to a single explicit-JSON value", () => {
    expect(serializeFilters(group([condition()]))).toBe(
      '{"title":{"_eq":"Hello"}}',
    );
  });

  it("coerces numeric values to numbers", () => {
    expect(parseSerialized(group([condition({ field: "id", value: "42", valueKind: "number" })]))).toEqual(
      { id: { _eq: 42 } },
    );
  });

  it("keeps non-numeric strings intact for string fields", () => {
    expect(parseSerialized(group([condition({ value: "  padded  " })]))).toEqual({
      title: { _eq: "  padded  " },
    });
  });

  it("emits every no-value operator without a meaningful value", () => {
    for (const operator of NO_VALUE_OPERATORS) {
      expect(hasValueOperator(operator)).toBe(false);
      // The UI sends an empty value with no-value operators.
      expect(parseSerialized(group([condition({ operator, value: "" })]))).toEqual({
        title: { [operator]: "" },
      });
    }
  });
});

describe("serializeFilters — array operators", () => {
  it("splits, trims and coerces _in values", () => {
    expect(
      parseSerialized(
        group([condition({ field: "id", operator: "_in", value: "1, 2 ,3", valueKind: "number" })]),
      ),
    ).toEqual({ id: { _in: [1, 2, 3] } });
  });

  it("splits _nin values and drops empty segments", () => {
    expect(
      parseSerialized(
        group([condition({ operator: "_nin", value: "First Post, , Second Post" })]),
      ),
    ).toEqual({ title: { _nin: ["First Post", "Second Post"] } });
  });

  it("turns _between into a two-element array", () => {
    expect(
      parseSerialized(
        group([
          condition({
            field: "id",
            operator: "_between",
            value: "1",
            valueTo: "5",
            valueKind: "number",
          }),
        ]),
      ),
    ).toEqual({ id: { _between: [1, 5] } });
  });

  it("marks the array operators as the only list-valued ones", () => {
    expect(ARRAY_OPERATORS).toEqual(["_in", "_nin", "_between"]);
  });
});

describe("serializeFilters — relations and counts", () => {
  const relationBase: Partial<FilterCondition> = {
    kind: "relation",
    relationField: "categories",
    childField: "name",
  };

  it("wraps relation paths in _some by default", () => {
    expect(
      parseSerialized(group([condition({ ...relationBase, field: "categories.name", value: "Text Post" })])),
    ).toEqual({ categories: { _some: { name: { _eq: "Text Post" } } } });
  });

  it("uses _none when the modifier says none", () => {
    expect(
      parseSerialized(
        group([
          condition({
            ...relationBase,
            field: "categories.name",
            modifier: "none",
            value: "Text Post",
          }),
        ]),
      ),
    ).toEqual({ categories: { _none: { name: { _eq: "Text Post" } } } });
  });

  it("wraps count conditions in _count", () => {
    expect(
      parseSerialized(
        group([
          condition({
            kind: "count",
            field: "categories._count",
            relationField: "categories",
            operator: "_gte",
            value: "1",
            valueKind: "number",
          }),
        ]),
      ),
    ).toEqual({ categories: { _count: { _gte: 1 } } });
  });
});

describe("serializeFilters — grouping and gating", () => {
  it("wraps multiple conditions in _and", () => {
    expect(
      parseSerialized(
        group([condition(), condition({ field: "id", value: "2", valueKind: "number" })]),
      ),
    ).toEqual({ _and: [{ title: { _eq: "Hello" } }, { id: { _eq: 2 } }] });
  });

  it("wraps multiple conditions in _or", () => {
    expect(
      parseSerialized(
        group(
          [condition({ value: "First" }), condition({ value: "Second" })],
          "or",
        ),
      ),
    ).toEqual({
      _or: [{ title: { _eq: "First" } }, { title: { _eq: "Second" } }],
    });
  });

  it("does not wrap a single condition even with OR logic", () => {
    expect(parseSerialized(group([condition()], "or"))).toEqual({
      title: { _eq: "Hello" },
    });
  });

  it("returns null / undefined for an empty or incomplete group", () => {
    expect(buildFilterObject(group([]))).toBeNull();
    expect(serializeFilters(group([]))).toBeUndefined();
    expect(buildFilterObject(group([condition({ field: "" })]))).toBeNull();
    expect(serializeFilters(group([condition({ value: "   " })]))).toBeUndefined();
  });

  it("skips incomplete rows but keeps complete ones", () => {
    expect(
      parseSerialized(
        group([condition({ field: "" }), condition({ value: "kept" })]),
      ),
    ).toEqual({ title: { _eq: "kept" } });
  });
});

describe("isConditionComplete", () => {
  it("requires a field and operator", () => {
    expect(isConditionComplete(condition())).toBe(true);
    expect(isConditionComplete(condition({ field: "" }))).toBe(false);
  });

  it("requires a value for value-taking operators", () => {
    expect(isConditionComplete(condition({ value: "" }))).toBe(false);
    expect(isConditionComplete(condition({ value: "   " }))).toBe(false);
  });

  it("accepts no-value operators without a value", () => {
    for (const operator of NO_VALUE_OPERATORS) {
      expect(isConditionComplete(condition({ operator, value: "" }))).toBe(true);
    }
  });

  it("requires both bounds for _between", () => {
    expect(
      isConditionComplete(
        condition({ operator: "_between", value: "1", valueTo: "", valueKind: "number" }),
      ),
    ).toBe(false);
    expect(
      isConditionComplete(
        condition({ operator: "_between", value: "1", valueTo: "5", valueKind: "number" }),
      ),
    ).toBe(true);
  });

  it("rejects non-numeric values for numeric fields", () => {
    expect(isConditionComplete(condition({ value: "abc", valueKind: "number" }))).toBe(false);
    expect(isConditionComplete(condition({ value: "12", valueKind: "number" }))).toBe(true);
    expect(
      isConditionComplete(
        condition({ operator: "_in", value: "1, two", valueKind: "number" }),
      ),
    ).toBe(false);
    expect(
      isConditionComplete(
        condition({ operator: "_in", value: "1, 2", valueKind: "number" }),
      ),
    ).toBe(true);
  });
});

describe("encodeFiltersParam / decodeFiltersParam", () => {
  const original: FilterGroup = {
    logic: "or",
    conditions: [
      condition({ id: "fc_1" }),
      condition({
        id: "fc_2",
        field: "categories.name",
        kind: "relation",
        relationField: "categories",
        childField: "name",
        modifier: "none",
        value: "Text Post",
        valueTo: "unused",
      }),
      condition({
        id: "fc_3",
        field: "categories._count",
        kind: "count",
        relationField: "categories",
        operator: "_gte",
        value: "1",
        valueKind: "number",
      }),
    ],
  };

  it("round-trips logic and conditions, dropping client ids", () => {
    const encoded = encodeFiltersParam(original);
    expect(encoded).toBeTypeOf("string");
    expect(encoded).not.toContain('"id"');

    const decoded = decodeFiltersParam(encoded);
    expect(decoded?.logic).toBe("or");
    expect(stripIds(decoded)).toEqual(stripIds(original));
    expect(decoded?.conditions.map((c) => c.id)).toEqual([
      expect.stringMatching(/^fc_/),
      expect.stringMatching(/^fc_/),
      expect.stringMatching(/^fc_/),
    ]);
  });

  it("returns null for an empty group", () => {
    expect(encodeFiltersParam(group([]))).toBeNull();
  });

  it("returns null for missing or malformed input", () => {
    for (const raw of [
      null,
      "",
      "not json",
      "[]",
      "42",
      '"a string"',
      '{"logic":"or"}',
      '{"conditions":"nope"}',
    ]) {
      expect(decodeFiltersParam(raw)).toBeNull();
    }
  });

  it("drops malformed condition entries but keeps valid ones", () => {
    const raw = JSON.stringify({
      logic: "sideways",
      conditions: [
        { field: "title", operator: "_eq", value: "keep", valueKind: "string", kind: "column" },
        { operator: "_eq", value: "no field", valueKind: "string", kind: "column" },
        { field: "title", value: "no operator", valueKind: "string", kind: "column" },
        { field: "title", operator: "_eq", value: "bad kind", valueKind: "string", kind: "other" },
        { field: "title", operator: "_eq", value: "bad value kind", valueKind: "nope", kind: "column" },
        "not an object",
      ],
    });

    const decoded = decodeFiltersParam(raw);
    expect(decoded?.logic).toBe("and");
    expect(stripIds(decoded)).toEqual([
      { field: "title", operator: "_eq", value: "keep", valueKind: "string", kind: "column" },
    ]);
  });

  it("normalizes optional fields from the URL payload", () => {
    const raw = JSON.stringify({
      logic: "and",
      conditions: [
        {
          field: "title",
          operator: "_eq",
          value: 7,
          valueTo: 9,
          valueKind: "string",
          kind: "column",
          modifier: "sometimes",
        },
      ],
    });

    const [restored] = decodeFiltersParam(raw)?.conditions ?? [];
    expect(restored.value).toBe("");
    expect(restored.valueTo).toBeUndefined();
    expect(restored.modifier).toBeUndefined();
    expect(restored.relationField).toBeUndefined();
  });
});
