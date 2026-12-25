/**
 * #1639: `ParameterPassing` answers once how a cnx function's parameter is
 * passed. A C callback typedef the function is wired to decides pointer or
 * value (#895), except where the parameter's own C type is the pointer: a
 * `cstring` is `const char*` by value, `mut` or not (ADR-046, #1609). 2.1
 * decides which wirings reach this answer (E0879).
 */
import { describe, expect, it } from "vitest";
import ParameterPassing from "../ParameterPassing";
import TTypeUtils from "../../../utils/TTypeUtils";
import type IProgram from "../../../types/IProgram";
import type IParameterPassing from "../../../types/IParameterPassing";
import type TType from "../../../types/TType";
import type IParameterInfo from "../../../types/symbols/IParameterInfo";

/** How `onNote`, whose one parameter is `parameter`, takes it when wired to `typedef` */
function passed(
  parameter: Pick<IParameterInfo, "type" | "isConst" | "isArray">,
  typedef: string | undefined,
  returnType: TType = TTypeUtils.createPrimitive("void"),
): IParameterPassing {
  const program = {
    symbolByCName: () => ({
      kind: "function",
      name: "onNote",
      returnType,
      parameters: [{ name: "msg", ...parameter }],
    }),
    passByValueParams: () => new Map<string, ReadonlySet<string>>(),
    knownEnums: () => new Set<string>(),
  } as unknown as IProgram;
  return ParameterPassing.of("onNote", 0, {
    program,
    callbackTypedefTypeFor: () => typedef,
    isKnownStruct: () => false,
    callbackTypes: new Map(),
  });
}

const BY_VALUE: IParameterPassing = {
  byValue: true,
  typedefPointer: false,
  typedefConst: false,
  cppPointer: false,
  argument: "value",
};

describe("ParameterPassing: a C string wired to a C callback typedef (#1609)", () => {
  const cstring = TTypeUtils.createExternal("cstring");

  it.each([
    ["no typedef", undefined],
    ["a typedef that spells the pointer", "void (*)(const char *)"],
    ["a typedef that names the pointer's type", "void (*)(frozen_text_t)"],
  ])("is by value, read-only or mut, with %s", (_case, typedef) => {
    for (const isConst of [true, false]) {
      expect(
        passed({ type: cstring, isConst, isArray: false }, typedef),
      ).toEqual(BY_VALUE);
    }
  });

  it("keeps an array of them as declared too, whatever the typedef says", () => {
    for (const isConst of [true, false]) {
      const names = { type: cstring, isConst, isArray: true };
      const declared = passed(names, undefined);
      expect(declared.typedefPointer).toBe(false);
      for (const typedef of [
        "void (*)(const char *const *)",
        "void (*)(const char **)",
        "void (*)(const char *names[2])",
      ]) {
        expect(passed(names, typedef), typedef).toEqual(declared);
      }
    }
  });

  it("leaves every other type to the typedef", () => {
    const count = { type: TTypeUtils.createPrimitive("u32"), isArray: false };
    const copied = "void (*)(uint32_t)";
    expect(passed({ ...count, isConst: true }, copied)).toEqual(BY_VALUE);
    // #2146: a `mut` one keeps its pointer, or the write is lost
    expect(passed({ ...count, isConst: false }, copied).byValue).toBe(false);
    expect(
      passed({ ...count, isConst: true }, "void (*)(const uint32_t *)"),
    ).toEqual({
      byValue: false,
      typedefPointer: true,
      typedefConst: true,
      cppPointer: true,
      argument: "reference",
    });
  });
});

describe("ParameterPassing: the C parameter a typedef describes (#1609)", () => {
  const count = {
    type: TTypeUtils.createPrimitive("u32"),
    isConst: true,
    isArray: false,
  };

  it("is the one after the buffer a string is returned through", () => {
    // ADR-045: `string<8> onNote(u32 msg)` is `void onNote(char out[9], ...)`
    const filled = "void (*)(char *out, uint32_t count)";
    const label = TTypeUtils.createString(8);
    expect(passed(count, filled, label)).toEqual(BY_VALUE);
    // Control: with no buffer, the first parameter is `out`, a pointer
    expect(passed(count, filled).typedefPointer).toBe(true);
  });

  it("leaves a pointer to a function to the declaration: it is a value", () => {
    const source = { ...count, type: TTypeUtils.createCallback("tick") };
    for (const isConst of [true, false]) {
      expect(
        passed({ ...source, isConst }, "void (*)(uint32_t (*source)(void))"),
      ).toEqual(BY_VALUE);
    }
  });
});
