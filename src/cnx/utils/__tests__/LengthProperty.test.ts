import { describe, expect, it } from "vitest";
import LengthProperty from "../LengthProperty";
import TTypeUtils from "../TTypeUtils";
import type IElementWidthFacts from "../types/IElementWidthFacts";
import type IHeaderTypeReading from "../../types/IHeaderTypeReading";
import type ILengthSubject from "../types/ILengthSubject";
import type TLengthUnit from "../types/TLengthUnit";
import type TLengthKind from "../types/TLengthKind";
import ReservedCnxName from "../ReservedCnxName";

const NO_FACTS: IElementWidthFacts = {
  enumBitWidth: () => null,
  enumBits: () => null,
  bitmapBitWidth: () => null,
};

const SCALAR: ILengthSubject = {
  namesType: false,
  category: "unsigned",
  isString: false,
  isArray: false,
  isStruct: false,
  isBitField: false,
  spelling: "u8",
};

const ruleOf = (property: string, subject: Partial<ILengthSubject>) =>
  LengthProperty.rule(LengthProperty.parse(property)!, {
    ...SCALAR,
    ...subject,
  }).kind;

describe("LengthProperty (ADR-058, #1175, #1975 review 2)", () => {
  it.each<[TLengthUnit, (number | string)[], number | null, number | null]>([
    ["element_count", [4], 8, 4],
    ["element_count", [3, 7], 8, 3],
    ["bit_length", [4], 16, 64],
    ["byte_length", [4], 16, 8],
    ["byte_length", [2, 3], 8, 6],
    ["bit_length", [], 32, 32],
    // byte lengths round up to the bytes that hold the bits
    ["byte_length", [], 3, 1],
    ["byte_length", [], 9, 2],
    ["byte_length", [3], 3, 2],
    // a dimension only C knows, or none settled, has no value here
    ["element_count", ["BUF_SIZE"], 8, null],
    ["byte_length", [4, "BUF_SIZE"], 8, null],
    ["byte_length", [0], 8, null],
    ["byte_length", [4], null, null],
    ["char_count", [], 8, null],
  ])("%s of %j at %s bits is %s", (unit, dims, bits, expected) => {
    expect(LengthProperty.of(unit, dims, bits)).toBe(expected);
  });

  it("names twelve properties, and knows the four removed ones", () => {
    expect(LengthProperty.NAMES).toHaveLength(12);
    expect(LengthProperty.parse("memory_char_count")).toEqual({
      kind: "memory",
      unit: "char_count",
    });
    expect(LengthProperty.parse("bit_length")).toBeNull();
    expect(LengthProperty.parse("type_length")).toBeNull();
    expect(LengthProperty.isLength("bit_length")).toBe(true);
    expect(LengthProperty.isLength("capacity")).toBe(false);
    expect(LengthProperty.removedHelp("char_count")).toContain(
      ".value_char_count",
    );
    expect(LengthProperty.removedHelp("type_bit_length")).toBeNull();
  });

  it("measures a string<N> by its N characters", () => {
    expect(LengthProperty.stringElementBits(15)).toBe(120);
  });

  it.each([
    [[0, 1, 2], 2],
    [[0], 1],
    [[0, 1], 1],
    [[0, 4], 3],
    [[255], 8],
    [[0, null], null],
    [[-1, 0], null],
  ])("an enum of %j is %s bits wide", (values, expected) => {
    expect(LengthProperty.enumBits(values)).toBe(expected);
  });

  it.each([
    ["a primitive", TTypeUtils.createPrimitive("u16"), 16],
    ["a bool, one bit", TTypeUtils.createPrimitive("bool"), 1],
    ["an enum no lookup finds", TTypeUtils.createEnum("EColor"), null],
    ["a string, its characters", TTypeUtils.createString(7), 56],
    ["a struct no lookup finds", TTypeUtils.createStruct("P"), null],
  ])("a declared %s is %s bits wide", (_label, type, expected) => {
    expect(
      LengthProperty.elementBitsOfType(
        type,
        () => undefined,
        () => null,
      ),
    ).toBe(expected);
  });

  it.each(["struct", "external"] as const)(
    "measures a header's %s type by its record, else by the file's headers (#2531)",
    (kind) => {
      const crate = (bits: number): IHeaderTypeReading => ({
        element: null,
        dimensions: [],
        volatile: false,
        spelling: null,
        named: null,
        bits,
        fieldCount: 3,
        namesStruct: true,
        noValue: null,
        pointer: false,
        call: null,
        fields: null,
        membersListed: false,
        header: null,
        isUnion: false,
        declaration: null,
        each: null,
      });
      // The reading file's own headers declare Crate at 88 bits
      const ownCrate = crate(88);
      const readOwn = (name: string) => (name === "Crate" ? ownCrate : null);

      expect(
        LengthProperty.elementBitsOfType(
          { kind, name: "Crate", header: crate(24) },
          () => undefined,
          readOwn,
        ),
      ).toBe(24);
      expect(
        LengthProperty.elementBitsOfType(
          { kind, name: "Crate" },
          () => undefined,
          readOwn,
        ),
      ).toBe(88);
    },
  );

  it("strips a string field's C buffer, its last dimension", () => {
    const s = TTypeUtils.createString(7);
    expect(LengthProperty.fieldDimensions(s, [8])).toEqual([]);
    expect(LengthProperty.fieldDimensions(s, [3, 8])).toEqual([3]);
    const u = TTypeUtils.createPrimitive("u8");
    expect(LengthProperty.fieldDimensions(u, [8])).toEqual([8]);
  });

  it("asks the facts for an enum's and a bitmap's width, after the primitives", () => {
    const facts: IElementWidthFacts = {
      enumBitWidth: (name) => (name === "motor_mode_t" ? 8 : null),
      enumBits: (name) => (name === "EMode" ? 2 : null),
      bitmapBitWidth: (name) => (name === "Flags" ? 16 : null),
    };
    expect(LengthProperty.elementBits("u32", facts)).toBe(32);
    expect(LengthProperty.elementBits("bool", facts)).toBe(1);
    expect(LengthProperty.elementBits("motor_mode_t", facts)).toBe(8);
    expect(LengthProperty.elementBits("EMode", facts)).toBe(2);
    expect(LengthProperty.elementBits("Flags", facts)).toBe(16);
    expect(LengthProperty.elementBits("uint8_t", NO_FACTS)).toBeNull();
  });

  describe("rule: the Decision's table", () => {
    const kinds: TLengthKind[] = ["value", "type", "memory"];
    const units: TLengthUnit[] = [
      "bit_length",
      "byte_length",
      "char_count",
      "element_count",
    ];
    const subjects: Record<string, Partial<ILengthSubject>> = {
      unsigned: {},
      signed: { category: "signed" },
      float: { category: "floating" },
      bool: { category: "boolean" },
      enum: { category: "enum" },
      string: { category: "none", isString: true },
      array: { isArray: true },
      struct: { category: "none", isStruct: true },
      bitField: { isBitField: true },
      typeName: { namesType: true },
      structType: { category: "none", isStruct: true, namesType: true },
    };
    // Each cell: what answers it, or "error"
    const table: Record<string, string[]> = {
      // value bit, value byte, value char, value element, type ..., memory ...
      unsigned: [
        "bits",
        "bits",
        "decimal",
        "error",
        "logical",
        "logical",
        "spelling",
        "error",
        "memory",
        "memory",
        "error",
        "error",
      ],
      signed: [
        "error",
        "error",
        "decimal",
        "error",
        "logical",
        "logical",
        "spelling",
        "error",
        "memory",
        "memory",
        "error",
        "error",
      ],
      float: [
        "logical",
        "logical",
        "error",
        "error",
        "logical",
        "logical",
        "spelling",
        "error",
        "memory",
        "memory",
        "error",
        "error",
      ],
      bool: [
        "logical",
        "logical",
        "spelling",
        "error",
        "logical",
        "logical",
        "spelling",
        "error",
        "memory",
        "memory",
        "error",
        "error",
      ],
      enum: [
        "logical",
        "logical",
        "spelling",
        "error",
        "logical",
        "logical",
        "spelling",
        "error",
        "memory",
        "memory",
        "error",
        "error",
      ],
      string: [
        "string",
        "string",
        "string",
        "error",
        "logical",
        "logical",
        "spelling",
        "error",
        "memory",
        "memory",
        "memory",
        "error",
      ],
      array: [
        "logical",
        "logical",
        "spelling",
        "logical",
        "logical",
        "logical",
        "spelling",
        "logical",
        "memory",
        "memory",
        "error",
        "logical",
      ],
      struct: [
        "logical",
        "logical",
        "spelling",
        "logical",
        "logical",
        "logical",
        "spelling",
        "logical",
        "memory",
        "memory",
        "error",
        "logical",
      ],
      bitField: [
        "bits",
        "bits",
        "decimal",
        "error",
        "logical",
        "logical",
        "spelling",
        "error",
        "error",
        "error",
        "error",
        "error",
      ],
      typeName: [
        "error",
        "error",
        "error",
        "error",
        "logical",
        "logical",
        "spelling",
        "error",
        "memory",
        "memory",
        "error",
        "error",
      ],
      structType: [
        "error",
        "error",
        "error",
        "error",
        "logical",
        "logical",
        "spelling",
        "logical",
        "memory",
        "memory",
        "error",
        "logical",
      ],
    };
    const cells = Object.entries(table).flatMap(([subject, row]) =>
      kinds.flatMap((kind, k) =>
        units.map((unit, u): [string, string, string] => [
          `${kind}_${unit}`,
          subject,
          row[k * 4 + u],
        ]),
      ),
    );
    it.each(cells)(".%s of %s is %s", (property, subject, expected) => {
      expect(ruleOf(property, subjects[subject])).toBe(expected);
    });

    it("a signed char count keeps its sign", () => {
      expect(
        LengthProperty.rule(LengthProperty.parse("value_char_count")!, {
          ...SCALAR,
          category: "signed",
        }),
      ).toEqual({ kind: "decimal", signed: true });
    });

    it("names the helper a runtime integer length needs, and no other", () => {
      expect(LengthProperty.helperOf({ kind: "bits" })).toBe(
        ReservedCnxName.VALUE_BIT_LENGTH_HELPER,
      );
      expect(LengthProperty.helperOf({ kind: "decimal", signed: true })).toBe(
        ReservedCnxName.VALUE_CHAR_COUNT_SIGNED_HELPER,
      );
      expect(LengthProperty.helperOf({ kind: "string" })).toBeNull();
    });

    it("reads at runtime only a value's length now: a helper's or strlen's", () => {
      expect(LengthProperty.readsAtRuntime({ kind: "bits" })).toBe(true);
      expect(
        LengthProperty.readsAtRuntime({ kind: "decimal", signed: false }),
      ).toBe(true);
      expect(LengthProperty.readsAtRuntime({ kind: "string" })).toBe(true);
      for (const kind of ["logical", "spelling", "memory"] as const) {
        expect(LengthProperty.readsAtRuntime({ kind })).toBe(false);
      }
    });

    it("types the memory row a u32 on every subject its rule answers, and .value_char_count where it counts now (#1806, #1742)", () => {
      const STRING = { ...SCALAR, category: "none", isString: true } as const;
      const subjects = [
        SCALAR,
        { ...SCALAR, isArray: true },
        STRING,
        { ...SCALAR, category: "enum" },
        { ...SCALAR, namesType: true },
      ] as const;
      for (const subject of subjects) {
        for (const property of ["memory_bit_length", "memory_byte_length"]) {
          expect(LengthProperty.operandType(property, subject)).toBe("u32");
        }
        expect(
          LengthProperty.operandType("memory_element_count", subject),
        ).toBeNull();
        expect(
          LengthProperty.operandType("type_byte_length", subject),
        ).toBeNull();
      }
      expect(LengthProperty.operandType("memory_char_count", STRING)).toBe(
        "u32",
      );
      expect(LengthProperty.operandType("value_char_count", SCALAR)).toBe(
        "u32",
      );
      expect(LengthProperty.operandType("value_char_count", STRING)).toBe(
        "u32",
      );
      expect(
        LengthProperty.operandType("value_char_count", {
          ...SCALAR,
          isArray: true,
        }),
      ).toBeNull();
      expect(LengthProperty.operandType("value_bit_length", SCALAR)).toBeNull();
      expect(
        LengthProperty.operandType("value_byte_length", STRING),
      ).toBeNull();
      expect(LengthProperty.operandType("bit_length", SCALAR)).toBeNull();
    });

    it("leaves untyped a read its rule rejects, so E0867 is reported (#1806 review)", () => {
      for (const subject of [
        SCALAR,
        { ...SCALAR, isArray: true },
        { ...SCALAR, category: "enum" },
      ] as const) {
        expect(
          LengthProperty.operandType("memory_char_count", subject),
        ).toBeNull();
      }
      const bitField = { ...SCALAR, isBitField: true };
      expect(
        LengthProperty.operandType("memory_byte_length", bitField),
      ).toBeNull();
      expect(
        LengthProperty.operandType("memory_bit_length", bitField),
      ).toBeNull();
      expect(
        LengthProperty.operandType("value_char_count", {
          ...SCALAR,
          namesType: true,
        }),
      ).toBeNull();
    });

    // #2583 review: the message names the field, not the type it holds
    it("names a bit-field by its spelling in the program", () => {
      const rule = LengthProperty.rule(
        LengthProperty.parse("memory_byte_length")!,
        { ...SCALAR, isBitField: true, fieldName: "s.MODE" },
      );
      expect(rule.kind === "error" && rule.message).toBe(
        ".memory_byte_length is not available on the bit-field 's.MODE'",
      );
    });

    it("writes the memory row in its own C type", () => {
      expect(LengthProperty.memoryC("sizeof(Cfg)", [3], true)).toBe(
        "((uint32_t)sizeof(Cfg) * 3U * 8U)",
      );
    });

    // #1609: `typedef struct { ... } grid_t[2][3];` names the array, and
    // nothing names its element
    it.each([
      ["the typedef's array", [2, 3], false, "sizeof(grid_t)"],
      ["one row of it", [3], false, "sizeof(grid_t) / 2U"],
      ["one element of it", [], false, "sizeof(grid_t) / 2U / 3U"],
      ["an array of it", [4, 2, 3], false, "sizeof(grid_t) * 4U"],
      ["an element's bits", [], true, "sizeof(grid_t) / 2U / 3U * 8U"],
    ])("measures %s by the typedef", (_what, dimensions, bits, product) => {
      expect(
        LengthProperty.memoryC("sizeof(struct { })", dimensions, bits, {
          name: "grid_t",
          dimensions: [2, 3],
        }),
      ).toBe(`((uint32_t)${product})`);
    });

    it("reads a string's characters now only for its value lengths", () => {
      expect(LengthProperty.readsStringNow("value_char_count")).toBe(true);
      expect(LengthProperty.readsStringNow("value_byte_length")).toBe(true);
      expect(LengthProperty.readsStringNow("type_char_count")).toBe(false);
      expect(LengthProperty.readsStringNow("char_count")).toBe(false);
    });
  });
});
