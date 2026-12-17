/**
 * Unit tests for StructDefault -- #1283 / #1570 / #1565: which fields of a
 * struct ADR-029 gives a non-zero default.
 */
import { describe, it, expect } from "vitest";
import StructDefault from "../StructDefault";
import type IStructDefaultFacts from "../../types/IStructDefaultFacts";
import type TSymbol from "../../types/symbols/TSymbol";

function facts(
  structs: Record<string, Record<string, string>>,
  callbacks: string[] = ["onTick"],
): IStructDefaultFacts {
  return {
    structFields: new Map(
      Object.entries(structs).map(([name, fields]) => [
        name,
        new Map(Object.entries(fields)),
      ]),
    ),
    isCallbackField: (structName, fieldName) =>
      callbacks.includes(structs[structName]?.[fieldName] ?? ""),
    enumZeroOf: (typeName) => (typeName === "Mode" ? "Mode__IDLE" : null),
    bitmapDefaultOf: (typeName) => (typeName === "Ranked" ? "0x1U" : null),
    // ADR-044 (#2602): `Slot.width` is `clamp(1, 8)`
    boundedStartOf: (structName, fieldName) =>
      structName === "Slot" && fieldName === "width" ? "1" : null,
  };
}

describe("StructDefault", () => {
  // ADR-044 (#2602): a bounded field whose bounds exclude 0 starts at low
  it("gives a bounded field its start, and a struct holding one its default", () => {
    const f = facts({
      Slot: { width: "u8", tag: "u8" },
      Rack: { first: "Slot", count: "u8" },
    });
    expect(StructDefault.fieldsOf("Slot", f)).toEqual([
      { fieldName: "width", value: { kind: "bounded", digits: "1" } },
    ]);
    expect(StructDefault.fieldsOf("Rack", f)).toEqual([
      { fieldName: "first", value: { kind: "struct", structName: "Slot" } },
    ]);
  });

  it("gives a callback field its function", () => {
    const f = facts({ Ticker: { handler: "onTick", count: "u32" } });

    expect(StructDefault.fieldsOf("Ticker", f)).toEqual([
      {
        fieldName: "handler",
        value: { kind: "callback", functionName: "onTick" },
      },
    ]);
  });

  // ADR-034 (#2583): a bitmap whose enum-typed field's default is not 0
  it("gives a bitmap field its bitmap's default, and a bitmap its own", () => {
    const f = facts({ Job: { task: "Ranked", flags: "Plain" } });

    expect(StructDefault.fieldsOf("Job", f)).toEqual([
      { fieldName: "task", value: { kind: "bitmap", literal: "0x1U" } },
    ]);
    expect(StructDefault.defaultOf("Ranked", false, f)).toEqual({
      kind: "bitmap",
      literal: "0x1U",
    });
  });

  it("gives a nested struct field its struct's default (#1570)", () => {
    const f = facts({
      Outer: { inner: "Inner", plain: "Plain" },
      Inner: { handler: "onTick" },
      Plain: { v: "u8" },
    });

    expect(StructDefault.fieldsOf("Outer", f)).toEqual([
      {
        fieldName: "inner",
        value: { kind: "struct", structName: "Inner" },
      },
    ]);
  });

  it("does not depend on declaration order (#1570)", () => {
    const innerFirst = facts({
      Inner: { handler: "onTick" },
      Outer: { inner: "Inner" },
    });
    const outerFirst = facts({
      Outer: { inner: "Inner" },
      Inner: { handler: "onTick" },
    });

    expect(StructDefault.fieldsOf("Outer", outerFirst)).toEqual(
      StructDefault.fieldsOf("Outer", innerFirst),
    );
  });

  it("has no default for an all-zero struct or a non-struct", () => {
    const f = facts({ Plain: { v: "u8" } });

    expect(StructDefault.hasDefault("Plain", f)).toBe(false);
    expect(StructDefault.hasDefault("u32", f)).toBe(false);
  });
  describe("factsOf (#1283 review: one builder for every reader)", () => {
    it("reads the struct table and each field's settled type (#1984)", () => {
      const structFields = new Map([
        ["Ticker", new Map([["handler", "onTick"]])],
      ]);
      const ticker = {
        kind: "struct",
        fields: new Map([
          ["handler", { type: { kind: "callback", name: "onTick" } }],
          ["count", { type: { kind: "primitive", primitive: "u32" } }],
          // a struct-typed field named like a function is not a callback
          ["named", { type: { kind: "struct", name: "onTick" } }],
        ]),
      } as unknown as TSymbol;
      const f = StructDefault.factsOf(
        {
          structFields,
          knownEnums: new Set(["Mode"]),
          enumMembers: new Map([["Mode", new Map([["IDLE", 0]])]]),
          memberCNames: new Map([["Mode", new Map([["IDLE", "Mode__IDLE"]])]]),
          bitmapFields: new Map(),
        },
        {
          symbolByCName: (cName) => (cName === "Ticker" ? ticker : undefined),
        },
      );

      expect(f.structFields).toBe(structFields);
      expect(f.isCallbackField("Ticker", "handler")).toBe(true);
      expect(f.isCallbackField("Ticker", "count")).toBe(false);
      expect(f.isCallbackField("Ticker", "named")).toBe(false);
      expect(f.isCallbackField("Other", "handler")).toBe(false);
      expect(f.enumZeroOf("Mode")).toBe("Mode__IDLE");
      expect(f.enumZeroOf("Ticker")).toBeNull();
      expect(f.bitmapDefaultOf("Ticker")).toBeNull();
    });
  });

  describe("spelledElement", () => {
    const f = facts({
      Ticker: { handler: "onTick" },
      Plain: { v: "u8" },
      EnumHolder: { m: "Mode" },
    });

    it.each([
      [{ kind: "callback", name: "onTick" }, "onTick"],
      [{ kind: "struct", name: "onTick" }, null],
      [{ kind: "struct", name: "Ticker" }, "Ticker"],
      [
        {
          kind: "array",
          elementType: { kind: "struct", name: "Ticker" },
          dimensions: [2],
        },
        "Ticker",
      ],
      [{ kind: "enum", name: "Mode" }, "Mode"],
      [{ kind: "struct", name: "EnumHolder" }, "EnumHolder"],
      [{ kind: "struct", name: "Plain" }, null],
      [{ kind: "primitive", primitive: "u8" }, null],
    ] as const)("%j spells %s", (type, expected) => {
      expect(StructDefault.spelledElement(type, f)).toBe(expected);
    });
  });

  it("gives an enum field its zero enumerator, at any depth (#1971)", () => {
    const f = facts({
      Inner: { m: "Mode", v: "u8" },
      Holder: { inner: "Inner" },
    });

    expect(StructDefault.fieldsOf("Inner", f)).toEqual([
      { fieldName: "m", value: { kind: "enum", enumerator: "Mode__IDLE" } },
    ]);
  });
});
