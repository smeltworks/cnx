import { describe, expect, it } from "vitest";
import ForeignTypeFacts from "../ForeignTypeFacts";
import type TCSymbol from "../../types/symbols/c/TCSymbol";

/** A lookup whose C typedefs are `typedefs`, name to its declaration */
const headerOf = (
  typedefs: Record<
    string,
    { type: string; isConst?: boolean; arrayDimensions?: number[] }
  >,
) => ({
  getCSymbol: (name: string) => {
    const declared = typedefs[name];
    return declared === undefined
      ? undefined
      : ({ name, kind: "type", ...declared } as unknown as TCSymbol);
  },
  getCppSymbol: () => undefined,
});

const HEADER = headerOf({
  op_fn: { type: "int32_t (*)(int32_t)" },
  op_alias: { type: "op_fn" },
  name_fn: { type: "char* (*)(void)", isConst: true },
  ops_t: { type: "op_fn", arrayDimensions: [4] },
  count_t: { type: "uint32_t" },
  loop_a: { type: "loop_b" },
  loop_b: { type: "loop_a" },
});

describe("ForeignTypeFacts.functionPointerSpelling (#1498)", () => {
  it.each([
    [
      "a spelling written inline",
      "int32_t (*)(int32_t)",
      "int32_t (*)(int32_t)",
    ],
    ["a typedef of one", "op_fn", "int32_t (*)(int32_t)"],
    ["a typedef of that typedef", "op_alias", "int32_t (*)(int32_t)"],
    [
      "a qualified name, looked up unqualified",
      "const op_alias",
      "int32_t (*)(int32_t)",
    ],
    // the typedef's leading `const` is recorded apart from its type
    ["a typedef whose result is const", "name_fn", "const char* (*)(void)"],
  ])("reaches the function pointer of %s", (_shape, type, spelling) => {
    expect(ForeignTypeFacts.functionPointerSpelling(type, HEADER)).toBe(
      spelling,
    );
  });

  it.each([
    ["a typedef of an array of them", "ops_t"],
    ["a typedef of a number", "count_t"],
    ["a name no header declares", "sensor_t"],
    ["typedefs that name each other", "loop_a"],
  ])("reaches none from %s", (_shape, type) => {
    expect(ForeignTypeFacts.functionPointerSpelling(type, HEADER)).toBeNull();
  });
});
