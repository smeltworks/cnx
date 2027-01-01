/**
 * #1991: what 2.2 decides one file requires. These cases came from
 * `TranspileState`'s include funnel and `ToolchainRequirements`, which held
 * this as shared state until 2.2 made it a value of its own; the negative
 * controls came with them -- one header per request, not a blanket, and only
 * the two headers whose plan blocks carry sites record one.
 */
import ClampTypes from "../ClampTypes";
import { describe, it, expect } from "vitest";
import PlannedRequirements from "../PlannedRequirements";
import type TDeferredSiteKey from "../../../types/TDeferredSiteKey";
import type TIncludeHeader from "../../../types/TIncludeHeader";

const HEADERS: readonly TIncludeHeader[] = [
  "string",
  "cmsis",
  "limits",
  "isr",
  "float_static_assert",
  "irq_wrappers",
];

const DEFERRED_KEYS: readonly TDeferredSiteKey[] = [
  "irq_wrappers",
  "float_static_assert",
  "ldrex_strex_loop",
];

describe("PlannedRequirements", () => {
  it.each(HEADERS)("%s requires that header and no other", (header) => {
    const requirements = new PlannedRequirements("a.cnx");
    requirements.require(header);
    expect(HEADERS.filter((h) => requirements.requires(h))).toEqual([header]);
  });

  it.each([
    ["float_static_assert", ["float_static_assert"]],
    ["irq_wrappers", ["irq_wrappers"]],
    ["isr", []],
    ["string", []],
  ] as const)("%s defers a site under: %j", (header, deferred) => {
    const requirements = new PlannedRequirements("a.cnx");
    requirements.require(header, 42);
    expect(
      DEFERRED_KEYS.filter((key) => requirements.sitesOf(key).length > 0),
    ).toEqual(deferred);
  });

  // #1452: a site that loses its path still counts as a site, so the path is
  // asserted, not just that a site exists.
  it("records the file the requirement came from, not just that it came", () => {
    const requirements = new PlannedRequirements("a.cnx");
    requirements.require("float_static_assert", 7);
    expect(requirements.sitesOf("float_static_assert")).toEqual([
      { sourcePath: "a.cnx", line: 7 },
    ]);
  });

  it("records a place once, however often it asks", () => {
    const requirements = new PlannedRequirements("a.cnx");
    requirements.require("irq_wrappers", 12);
    requirements.require("irq_wrappers", 12);
    expect(requirements.sitesOf("irq_wrappers")).toEqual([
      { sourcePath: "a.cnx", line: 12 },
    ]);
  });

  it("keys a cast helper by its types, and needs <limits.h> for it", () => {
    const requirements = new PlannedRequirements("a.cnx");
    expect(requirements.requires("limits")).toBe(false);
    requirements.castHelper("f32", "u8");
    expect([...requirements.castHelpers]).toEqual(["f32_u8"]);
    expect(requirements.requires("limits")).toBe(true);
  });

  it("needs the enum clamp helper and the enum's run table once a value is clamped (#2583)", () => {
    const requirements = new PlannedRequirements("a.cnx");
    expect(requirements.emitsEnumClampHelper).toBe(false);
    const table = requirements.noteEnumClamp("Sparse", [
      { first: 1, last: 1 },
      { first: 4, last: 5 },
    ]);
    expect(table).toBe("cnx_enum_runs_Sparse");
    expect(requirements.emitsEnumClampHelper).toBe(true);
    expect([...requirements.enumRuns]).toEqual([["Sparse", [1, 1, 4, 5]]]);
  });

  it("keys a safe division by its name", () => {
    const requirements = new PlannedRequirements("a.cnx");
    const helper = {
      name: "cnx_safe_mod_i16",
      operation: "mod" as const,
      cnxType: "i16",
      inner: "cnx_clamp_mod_i16",
      operandType: "int16_t",
      divisorType: "int32_t",
      divisorLimit: null,
      reduction: null,
      narrowing: null,
    };
    requirements.safeDivision(helper);
    expect([...requirements.safeDivisions.values()]).toEqual([helper]);
  });

  // #1790 review: every call with the name shares one body, so a second
  // inner helper would silently replace the first call's
  it("refuses a safe division planned with two inner helpers", () => {
    const requirements = new PlannedRequirements("a.cnx");
    const helper = {
      name: "cnx_safe_div_i32",
      operation: "div" as const,
      cnxType: "i32",
      inner: "cnx_clamp_div_i32",
      operandType: "int32_t",
      divisorType: "int64_t",
      divisorLimit: null,
      reduction: null,
      narrowing: null,
    };
    requirements.safeDivision(helper);
    requirements.safeDivision({ ...helper });
    expect(() =>
      requirements.safeDivision({ ...helper, inner: "cnx_wrap_div_i32" }),
    ).toThrow("cnx_safe_div_i32 is planned with one body");
  });

  // #2602: the bounds a helper reduces and narrows into are its body too
  it("refuses a safe division planned with two narrowings", () => {
    const requirements = new PlannedRequirements("a.cnx");
    const helper = {
      name: "cnx_safe_div_u8_into_clamp_bounds",
      operation: "div" as const,
      cnxType: "u8",
      inner: null,
      operandType: "uint8_t",
      divisorType: "uint32_t",
      divisorLimit: "UINT8_MAX",
      reduction: null,
      narrowing: "cnx_clamp_bounds_u8",
    };
    requirements.safeDivision(helper);
    expect(() =>
      requirements.safeDivision({ ...helper, narrowing: "cnx_wrap_bounds_u8" }),
    ).toThrow("cnx_safe_div_u8_into_clamp_bounds is planned with one body");
    expect(() =>
      requirements.safeDivision({
        ...helper,
        reduction: { helper: "cnx_clamp_bounds_u8", ofOperands: false },
      }),
    ).toThrow("cnx_safe_div_u8_into_clamp_bounds is planned with one body");
  });

  it("keys an overflow helper by its planned name (#1790)", () => {
    const requirements = new PlannedRequirements("a.cnx");
    requirements.overflowHelper({
      name: "cnx_clamp_mul_u8",
      behavior: "clamp",
      operation: "mul",
      cnxType: "u8",
      types: ClampTypes.of("u8"),
    });
    requirements.overflowHelper({
      name: "cnx_wrap_div_i32",
      behavior: "wrap",
      operation: "div",
      cnxType: "i32",
      types: ClampTypes.of("i32"),
    });
    expect([...requirements.overflowHelpers.keys()]).toEqual([
      "cnx_clamp_mul_u8",
      "cnx_wrap_div_i32",
    ]);
  });

  it("notes the LDREX/STREX loop and its site", () => {
    const requirements = new PlannedRequirements("a.cnx");
    expect(requirements.emitsLdrexStrexLoop).toBe(false);
    requirements.noteLdrexStrexLoop();
    expect(requirements.emitsLdrexStrexLoop).toBe(true);
    expect(requirements.sitesOf("ldrex_strex_loop")).toEqual([
      { sourcePath: "a.cnx", line: null },
    ]);
  });

  it("holds a forwarding function for each value one stands for (ADR-029)", () => {
    const requirements = new PlannedRequirements("a.cnx");
    const planned = {
      name: "cnx_forward_millis_as_unsigned_int",
      definedIn: "a.cnx",
      callee: "millis",
      result: "uint32_t",
      returnsValue: true,
      resultCast: "uint32_t",
      parameters: [],
      numbers: ["unsigned int"],
    };
    expect(requirements.forwardingFunctions).toEqual([]);
    requirements.forwardingFunction(planned);
    requirements.forwardingFunction({ ...planned, definedIn: "home.cnx" });
    expect(
      requirements.forwardingFunctions.map((each) => each.definedIn),
    ).toEqual(["a.cnx", "home.cnx"]);
  });
});
