import SafeDivisionTypes from "../../../../../2-Plan/SafeDivisionTypes";
import ClampTypes from "../../../../../2-Plan/ClampTypes";
import type IPlannedSafeDivision from "../../../../../../types/IPlannedSafeDivision";
import type IPlannedOverflowHelper from "../../../../../../types/IPlannedOverflowHelper";
import ReservedCnxName from "../../../../../../utils/ReservedCnxName";
import { describe, expect, it } from "vitest";
import helperGenerators from "../HelperGenerator";

/** ADR-044 helpers as 2.2 plans them, from `"add_u8"`-style keys */
const overflowHelpers = (
  clamp: readonly string[],
  wrap: readonly string[] = [],
): IPlannedOverflowHelper[] =>
  [
    ...clamp.map((key) => ["clamp", key] as const),
    ...wrap.map((key) => ["wrap", key] as const),
  ].map(([behavior, key]) => {
    const [operation, cnxType] = key.split("_");
    return {
      name: ReservedCnxName.overflowHelper(behavior, operation, cnxType),
      behavior,
      operation,
      cnxType,
      types: ClampTypes.of(cnxType),
    };
  });

const {
  generateOverflowHelpers,
  generateSafeDivHelpers,
  generateCastHelpers,
  generateEnumClampHelper,
  generateEnumRunTables,
  generateEnumFieldClampHelpers,
} = helperGenerators;

/** ADR-051 helpers that divide in plain C, from `"div_u8"`-style keys */
const safeHelpers = (keys: readonly string[]): IPlannedSafeDivision[] =>
  keys.map((key) => {
    const [operation, cnxType] = key.split("_");
    return SafeDivisionTypes.planned(
      `cnx_safe_${key}`,
      operation as "div" | "mod",
      cnxType,
      null,
      null,
      null,
    );
  });

describe("HelperGenerator - generateOverflowHelpers", () => {
  describe("empty input", () => {
    it("returns empty array for empty set", () => {
      const result = generateOverflowHelpers(overflowHelpers([]), false);
      expect(result).toEqual([]);
    });

    it("returns empty array for empty set in debug mode", () => {
      const result = generateOverflowHelpers(overflowHelpers([]), true);
      expect(result).toEqual([]);
    });
  });

  describe("unsigned types - clamp mode", () => {
    it("generates u8 add helper", () => {
      const result = generateOverflowHelpers(
        overflowHelpers(["add_u8"]),
        false,
      );
      expect(result.join("\n")).toContain("cnx_clamp_add_u8");
      expect(result.join("\n")).toContain("(uint8_t)(a + (uint8_t)b)");
      expect(result.join("\n")).toContain("uint8_t");
      expect(result.join("\n")).toContain("return UINT8_MAX");
    });

    it("generates u16 sub helper", () => {
      const result = generateOverflowHelpers(
        overflowHelpers(["sub_u16"]),
        false,
      );
      expect(result.join("\n")).toContain("cnx_clamp_sub_u16");
      expect(result.join("\n")).toContain("(uint16_t)(a - (uint16_t)b)");
      expect(result.join("\n")).toContain("uint16_t");
      expect(result.join("\n")).toContain("return 0");
    });

    it("generates u32 mul helper", () => {
      const result = generateOverflowHelpers(
        overflowHelpers(["mul_u32"]),
        false,
      );
      expect(result.join("\n")).toContain("cnx_clamp_mul_u32");
      expect(result.join("\n")).toContain("(uint32_t)(a * (uint32_t)b)");
      expect(result.join("\n")).toContain("uint32_t");
    });

    it("generates u64 add helper", () => {
      const result = generateOverflowHelpers(
        overflowHelpers(["add_u64"]),
        false,
      );
      expect(result.join("\n")).toContain("cnx_clamp_add_u64");
      expect(result.join("\n")).toContain("uint64_t");
      expect(result.join("\n")).toContain("UINT64_MAX");
    });
  });

  describe("signed types - clamp mode", () => {
    it("generates i8 add helper with wider arithmetic", () => {
      const result = generateOverflowHelpers(
        overflowHelpers(["add_i8"]),
        false,
      );
      expect(result.join("\n")).toContain("cnx_clamp_add_i8");
      expect(result.join("\n")).toContain("int8_t");
      // i8 uses wider arithmetic (i16 or i32)
      expect(result.join("\n")).toContain("INT8_MAX");
      expect(result.join("\n")).toContain("INT8_MIN");
    });

    it("generates i16 sub helper with wider arithmetic", () => {
      const result = generateOverflowHelpers(
        overflowHelpers(["sub_i16"]),
        false,
      );
      expect(result.join("\n")).toContain("cnx_clamp_sub_i16");
      expect(result.join("\n")).toContain("int16_t");
    });

    it("generates i32 mul helper with wider arithmetic", () => {
      const result = generateOverflowHelpers(
        overflowHelpers(["mul_i32"]),
        false,
      );
      expect(result.join("\n")).toContain("cnx_clamp_mul_i32");
      expect(result.join("\n")).toContain("int32_t");
    });

    it("generates i64 add helper with direct check (no wider type)", () => {
      const result = generateOverflowHelpers(
        overflowHelpers(["add_i64"]),
        false,
      );
      expect(result.join("\n")).toContain("cnx_clamp_add_i64");
      expect(result.join("\n")).toContain("int64_t");
      expect(result.join("\n")).toContain("INT64_MAX");
      expect(result.join("\n")).toContain("INT64_MIN");
      // i64 doesn't use builtin - uses direct checks
      expect(result.join("\n")).toContain("return a + b");
    });

    it("generates i64 sub helper with direct check", () => {
      const result = generateOverflowHelpers(
        overflowHelpers(["sub_i64"]),
        false,
      );
      expect(result.join("\n")).toContain("cnx_clamp_sub_i64");
      expect(result.join("\n")).toContain("return a - b");
    });

    it("generates i64 mul helper with direct check", () => {
      const result = generateOverflowHelpers(
        overflowHelpers(["mul_i64"]),
        false,
      );
      expect(result.join("\n")).toContain("cnx_clamp_mul_i64");
      expect(result.join("\n")).toContain("return a * b");
    });
  });

  describe("debug mode", () => {
    it("includes stdio and stdlib headers", () => {
      const result = generateOverflowHelpers(overflowHelpers(["add_u8"]), true);
      expect(result.join("\n")).toContain("#include <stdio.h>");
      expect(result.join("\n")).toContain("#include <stdlib.h>");
    });

    it("generates panic on overflow for unsigned add", () => {
      const result = generateOverflowHelpers(overflowHelpers(["add_u8"]), true);
      expect(result.join("\n")).toContain("fprintf(stderr");
      expect(result.join("\n")).toContain("PANIC");
      expect(result.join("\n")).toContain("abort()");
    });

    it("generates panic on underflow for unsigned sub", () => {
      const result = generateOverflowHelpers(
        overflowHelpers(["sub_u16"]),
        true,
      );
      expect(result.join("\n")).toContain("underflow");
      expect(result.join("\n")).toContain("abort()");
    });

    it("generates panic for signed overflow", () => {
      const result = generateOverflowHelpers(
        overflowHelpers(["add_i32"]),
        true,
      );
      expect(result.join("\n")).toContain("PANIC");
      expect(result.join("\n")).toContain("overflow");
    });

    it("generates panic for i64 operations", () => {
      const result = generateOverflowHelpers(
        overflowHelpers(["mul_i64"]),
        true,
      );
      expect(result.join("\n")).toContain("fprintf(stderr");
      expect(result.join("\n")).toContain("abort()");
    });
  });

  describe("multiple operations", () => {
    it("generates multiple helpers in sorted order", () => {
      const ops = overflowHelpers(["mul_u32", "add_u8", "sub_u16"]);
      const result = generateOverflowHelpers(ops, false);
      const code = result.join("\n");

      // Should have all three
      expect(code).toContain("cnx_clamp_add_u8");
      expect(code).toContain("cnx_clamp_mul_u32");
      expect(code).toContain("cnx_clamp_sub_u16");

      // Verify sorted order (add_u8 before mul_u32 before sub_u16)
      const addIndex = code.indexOf("cnx_clamp_add_u8");
      const mulIndex = code.indexOf("cnx_clamp_mul_u32");
      const subIndex = code.indexOf("cnx_clamp_sub_u16");
      expect(addIndex).toBeLessThan(mulIndex);
      expect(mulIndex).toBeLessThan(subIndex);
    });

    it("includes limits.h header", () => {
      const result = generateOverflowHelpers(
        overflowHelpers(["add_u8"]),
        false,
      );
      expect(result.join("\n")).toContain("#include <limits.h>");
    });
  });

  describe("invalid operations", () => {
    it("skips unknown operations", () => {
      const result = generateOverflowHelpers(
        overflowHelpers(["unknown_u8"]),
        false,
      );
      // Should still have header but no helper functions
      expect(result.join("\n")).toContain("#include <limits.h>");
      expect(result.join("\n")).not.toContain("cnx_clamp_unknown");
    });
  });
});

describe("HelperGenerator - generateSafeDivHelpers", () => {
  describe("empty input", () => {
    it("returns empty array for empty set", () => {
      const result = generateSafeDivHelpers([]);
      expect(result).toEqual([]);
    });
  });

  describe("div helpers", () => {
    it("generates u8 div helper", () => {
      const result = generateSafeDivHelpers(safeHelpers(["div_u8"]));
      const code = result.join("\n");
      expect(code).toContain("cnx_safe_div_u8");
      expect(code).toContain("uint8_t");
      expect(code).toContain("divisor == 0");
      expect(code).toContain("return true");
      expect(code).toContain("return false");
    });

    it("generates i32 div helper", () => {
      const result = generateSafeDivHelpers(safeHelpers(["div_i32"]));
      const code = result.join("\n");
      expect(code).toContain("cnx_safe_div_i32");
      expect(code).toContain("int32_t");
    });

    it("generates u64 div helper", () => {
      const result = generateSafeDivHelpers(safeHelpers(["div_u64"]));
      const code = result.join("\n");
      expect(code).toContain("cnx_safe_div_u64");
      expect(code).toContain("uint64_t");
    });
  });

  describe("mod helpers", () => {
    it("generates u16 mod helper", () => {
      const result = generateSafeDivHelpers(safeHelpers(["mod_u16"]));
      const code = result.join("\n");
      expect(code).toContain("cnx_safe_mod_u16");
      expect(code).toContain("uint16_t");
      expect(code).toContain("numerator % (uint16_t)divisor");
    });

    it("generates i64 mod helper", () => {
      const result = generateSafeDivHelpers(safeHelpers(["mod_i64"]));
      const code = result.join("\n");
      expect(code).toContain("cnx_safe_mod_i64");
      expect(code).toContain("int64_t");
    });
  });

  describe("multiple helpers", () => {
    it("generates both div and mod for same type", () => {
      const result = generateSafeDivHelpers(
        safeHelpers(["div_u32", "mod_u32"]),
      );
      const code = result.join("\n");
      expect(code).toContain("cnx_safe_div_u32");
      expect(code).toContain("cnx_safe_mod_u32");
    });

    it("generates helpers for multiple types", () => {
      const result = generateSafeDivHelpers(
        safeHelpers(["div_u8", "div_i32", "mod_u64"]),
      );
      const code = result.join("\n");
      expect(code).toContain("cnx_safe_div_u8");
      expect(code).toContain("cnx_safe_div_i32");
      expect(code).toContain("cnx_safe_mod_u64");
    });

    it("does not emit its own stdbool.h include (#1108)", () => {
      // The <stdbool.h> dependency is signalled via requireInclude("stdbool")
      // when the safe-div effect is applied, so it flows through the single
      // addAutoIncludes path. The helper must not emit a duplicate include.
      const result = generateSafeDivHelpers(safeHelpers(["div_u8"]));
      expect(result.join("\n")).not.toContain("#include <stdbool.h>");
    });

    it("divides a signed quotient through its ADR-044 helper (#1790)", () => {
      const code = generateSafeDivHelpers([
        {
          name: "cnx_safe_wrap_div_i32",
          operation: "div",
          cnxType: "i32",
          inner: "cnx_wrap_div_i32",
          operandType: "int32_t",
          divisorType: "int64_t",
          divisorLimit: null,
          reduction: null,
          narrowing: null,
        },
      ]).join("\n");
      expect(code).toContain("cnx_safe_wrap_div_i32(int32_t* output");
      expect(code).toContain("*output = cnx_wrap_div_i32(numerator, divisor);");
    });

    // ADR-044 (#2602): the call is `out <- n / d`, so both the quotient and
    // a divisor past the type's 0 are reduced and narrowed as that store is
    it("reduces and narrows every result into the bounds it is passed", () => {
      const code = generateSafeDivHelpers([
        {
          name: "cnx_safe_div_u8_clamp_bounds_into_wrap_bounds",
          operation: "div",
          cnxType: "u8",
          inner: null,
          operandType: "uint8_t",
          divisorType: "uint32_t",
          divisorLimit: "UINT8_MAX",
          reduction: { helper: "cnx_clamp_bounds_u8", ofOperands: false },
          narrowing: "cnx_wrap_bounds_u8",
        },
      ]).join("\n");
      expect(code).toContain(
        "(uint8_t* output, uint8_t numerator, uint32_t divisor, uint8_t defaultValue, uint8_t low, uint8_t high, uint8_t outputLow, uint8_t outputHigh)",
      );
      expect(code).toContain(
        "*output = cnx_wrap_bounds_u8(cnx_clamp_bounds_u8(0U, low, high), outputLow, outputHigh);",
      );
      expect(code).toContain(
        "*output = cnx_wrap_bounds_u8(cnx_clamp_bounds_u8(numerator / (uint8_t)divisor, low, high), outputLow, outputHigh);",
      );
      expect(code).toContain("*output = defaultValue;");
      expect(code).toContain("/* ADR-044 / Issue #2602:");
    });

    it("lets a wrap reduction divide, from the operands", () => {
      const code = generateSafeDivHelpers([
        {
          name: "cnx_safe_mod_i8_wrap_bounds",
          operation: "mod",
          cnxType: "i8",
          inner: null,
          operandType: "int8_t",
          divisorType: "int32_t",
          divisorLimit: null,
          reduction: { helper: "cnx_wrap_bounds_mod_i8", ofOperands: true },
          narrowing: null,
        },
      ]).join("\n");
      expect(code).toContain(
        "*output = cnx_wrap_bounds_mod_i8(numerator, divisor, low, high);",
      );
      expect(code).not.toContain("outputLow");
    });

    it("includes ADR-051 comment", () => {
      const result = generateSafeDivHelpers(safeHelpers(["div_u8"]));
      expect(result.join("\n")).toContain("ADR-051");
    });
  });

  describe("output pointer pattern", () => {
    it("uses output pointer for result", () => {
      const result = generateSafeDivHelpers(safeHelpers(["div_u32"]));
      const code = result.join("\n");
      expect(code).toContain("uint32_t* output");
      expect(code).toContain("*output = numerator / (uint32_t)divisor");
    });

    // #2415: the divisor is the overflow helper's wider `b`, so a divisor
    // past the operand's type is not narrowed first
    it("takes the divisor in the overflow helper's wider type", () => {
      const code = generateSafeDivHelpers(
        safeHelpers(["div_u8", "div_u32", "div_u64"]),
      ).join("\n");
      expect(code).toContain(
        "cnx_safe_div_u8(uint8_t* output, uint8_t numerator, uint32_t divisor, uint8_t defaultValue)",
      );
      expect(code).toContain(
        "cnx_safe_div_u32(uint32_t* output, uint32_t numerator, uint64_t divisor, uint32_t defaultValue)",
      );
      // A divisor past the type is answered by comparison, so the division
      // stays in the type's own width
      expect(code).toContain("if (divisor > UINT32_MAX) {");
      expect(code).toContain("if (divisor > UINT8_MAX) {");
      // u64 has no wider type, and nothing past it to compare
      expect(code).toContain(
        "cnx_safe_div_u64(uint64_t* output, uint64_t numerator, uint64_t divisor, uint64_t defaultValue)",
      );
      expect(code).not.toContain("UINT64_MAX");
    });

    it("sets default value on error", () => {
      const result = generateSafeDivHelpers(safeHelpers(["div_u32"]));
      const code = result.join("\n");
      expect(code).toContain("defaultValue");
      expect(code).toContain("*output = defaultValue");
    });
  });

  describe("skip unused types", () => {
    it("only generates requested type helpers", () => {
      const result = generateSafeDivHelpers(safeHelpers(["div_u8"]));
      const code = result.join("\n");
      expect(code).toContain("cnx_safe_div_u8");
      expect(code).not.toContain("cnx_safe_div_u16");
      expect(code).not.toContain("cnx_safe_div_u32");
      expect(code).not.toContain("cnx_safe_mod_u8");
    });
  });
});

// #1668: a saturating cast whose operand has a side effect calls a helper, so
// the operand -- its parameter -- is evaluated once
describe("generateCastHelpers", () => {
  it("emits nothing when no cast needs one", () => {
    expect(generateCastHelpers([], false)).toEqual([]);
  });

  it("emits one helper per pair, the bounded ternary over its parameter", () => {
    const code = generateCastHelpers(["f32_u8", "f64_i16"], false).join("\n");
    expect(code).toContain(
      "static inline uint8_t cnx_cast_sat_f32_u8(float value) {",
    );
    expect(code).toContain(
      "static inline int16_t cnx_cast_sat_f64_i16(double value) {",
    );
    expect(code).toContain(
      "return ((value) >= ((float)UINT8_MAX) ? (uint8_t)UINT8_MAX : (value) < 0.0f ? (uint8_t)0 : (uint8_t)(value));",
    );
  });

  it("spells the casts static_cast in C++", () => {
    const code = generateCastHelpers(["f32_u8"], true).join("\n");
    expect(code).toContain("static_cast<uint8_t>(UINT8_MAX)");
    expect(code).not.toContain("(uint8_t)UINT8_MAX");
  });
});

describe("HelperGenerator - generateEnumClampHelper (#2583)", () => {
  it("emits nothing when no value is clamped into an enum", () => {
    expect(generateEnumClampHelper(false)).toEqual([]);
  });

  it("clamps the bits, passed once, to the nearest member by the run table", () => {
    const lines = generateEnumClampHelper(true);
    expect(lines[0]).toContain("ADR-034 / Issue #2583");
    expect(lines).toContain(
      "static inline uint32_t cnx_clamp_enum(uint32_t bits, const uint32_t runs[], uint32_t length) {",
    );
    // Above the highest member: the highest
    expect(lines).toContain("    uint32_t clamped = runs[length - 1U];");
    // In a run: the value itself
    expect(lines).toContain("                clamped = bits;");
    // Below the lowest, or closer to the run above: that run's first
    expect(lines).toContain(
      "            } else if ((i == 0U) || ((first - bits) < (bits - below))) {",
    );
    // Closer to the run below, or a tie: the lower member
    expect(lines).toContain("                clamped = below;");
    // One break, at the run the value is at or below (MISRA C:2012 Rule 15.4)
    expect(lines.filter((line) => line.includes("break;"))).toHaveLength(1);
  });

  it("records the Rule 10.5 deviation of the conversion each read makes", () => {
    const comment = generateEnumClampHelper(true).slice(0, 10).join(" ");
    expect(comment).toContain("MISRA C:2012 Rule 10.5 deviation");
    expect(comment).toContain(
      "Every value this returns is a member of the enum",
    );
    expect(comment).toContain("the lower one on a    tie");
    expect(comment).not.toMatch(/\/\*.*\/\*/);
  });

  it("records why a bit of the field is taken from the unconverted result", () => {
    const comment = generateEnumClampHelper(true).slice(0, 10).join(" ");
    expect(comment).toContain(
      "an enum operand of a shift breaks MISRA C:2012 Rule 10.1",
    );
    expect(comment.trimEnd().endsWith("*/")).toBe(true);
  });
});

describe("HelperGenerator - generateEnumRunTables (#2583)", () => {
  it("emits nothing when no value is clamped into an enum", () => {
    expect(generateEnumRunTables([])).toEqual([]);
  });

  it("writes each enum's runs as a static table of unsigned values", () => {
    expect(
      generateEnumRunTables([
        ["Mode", [0, 2]],
        ["Sparse", [1, 1, 4, 5]],
      ]),
    ).toEqual([
      "static const uint32_t cnx_enum_runs_Mode[2U] = {0U, 2U};",
      "static const uint32_t cnx_enum_runs_Sparse[4U] = {1U, 1U, 4U, 5U};",
      "",
    ]);
  });
});

describe("HelperGenerator - generateEnumFieldClampHelpers (#2583)", () => {
  it("emits nothing when no run-time value is written to a whole bitmap", () => {
    expect(generateEnumFieldClampHelpers([], false)).toEqual([]);
  });

  it("clamps one field through the clamp helper, keeping every other bit, per backing type", () => {
    const lines = generateEnumFieldClampHelpers(["u8", "u32"], false);
    expect(lines[0]).toContain("ADR-034 / Issue #2583");
    expect(lines).toContain(
      "static inline uint8_t cnx_clamp_enum_field_u8(uint8_t value, uint32_t mask, uint32_t offset, const uint32_t runs[], uint32_t length) {",
    );
    expect(lines).toContain("    const uint32_t whole = (uint32_t)value;");
    expect(lines).toContain(
      "    const uint32_t clamped = cnx_clamp_enum((whole >> offset) & mask, runs, length);",
    );
    expect(lines).toContain(
      "    return (uint8_t)((whole & ~(mask << offset)) | (clamped << offset));",
    );
    expect(lines).toContain(
      "static inline uint32_t cnx_clamp_enum_field_u32(uint32_t value, uint32_t mask, uint32_t offset, const uint32_t runs[], uint32_t length) {",
    );
  });

  it("spells its conversions as C++ casts in C++", () => {
    expect(generateEnumFieldClampHelpers(["u16"], true)).toContain(
      "    return static_cast<uint16_t>((whole & ~(mask << offset)) | (clamped << offset));",
    );
  });
});
