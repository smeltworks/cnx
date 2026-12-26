/**
 * #1639: `ParameterPassing` answers once how a cnx function's parameter is
 * passed. A C callback typedef the function is wired to decides pointer or
 * value (#895), as 1.4 read it (`CallbackCompatibility`); a `cstring`, which
 * is `const char*` by value, `mut` or not (ADR-046, #1609), it leaves to the
 * declaration. 2.1 decides which wirings reach this answer (E0879).
 */
import { describe, expect, it } from "vitest";
import ParameterPassing from "../ParameterPassing";
import TTypeUtils from "../../../utils/TTypeUtils";
import type ICallbackParameterTaking from "../../../types/ICallbackParameterTaking";
import type IProgram from "../../../types/IProgram";
import type IParameterPassing from "../../../types/IParameterPassing";
import type IParameterInfo from "../../../types/symbols/IParameterInfo";

/**
 * How `onNote`, whose one parameter is `parameter`, takes it where a C
 * callback typedef takes that as `taking`; `undefined` where it is wired to
 * none. `scalars` names the parameters 1.4 found to be read-only scalars
 */
function passed(
  parameter: Pick<IParameterInfo, "type" | "isConst" | "isArray">,
  taking: ICallbackParameterTaking | null | undefined,
  isDirectCall = true,
  scalars: readonly string[] = [],
): IParameterPassing {
  const program = {
    symbolByCName: () => ({
      kind: "function",
      name: "onNote",
      returnType: TTypeUtils.createPrimitive("void"),
      parameters: [{ name: "msg", ...parameter }],
    }),
    passByValueParams: () => new Map([["onNote", new Set(scalars)]]),
    knownEnums: () => new Set<string>(),
    callbackCompatibleFunctions: () =>
      new Map(
        taking === undefined
          ? []
          : [["onNote", { name: "note_cb_t", takes: [taking] }]],
      ),
  } as unknown as IProgram;
  return ParameterPassing.of(
    "onNote",
    0,
    { program, isKnownStruct: () => false, callbackTypes: new Map() },
    isDirectCall,
  );
}

const BY_VALUE: IParameterPassing = {
  byValue: true,
  typedefPointer: false,
  typedefConst: false,
  cppPointer: false,
  argument: "value",
};

const THROUGH_A_POINTER: IParameterPassing = {
  byValue: false,
  typedefPointer: true,
  typedefConst: false,
  cppPointer: true,
  argument: "reference",
};

describe("ParameterPassing: a function wired to a C callback typedef", () => {
  const count = { type: TTypeUtils.createPrimitive("u32"), isArray: false };

  it("takes a parameter the typedef takes as a copy by value", () => {
    const copied = { by: "value", type: "uint32_t" } as const;
    expect(passed({ ...count, isConst: true }, copied)).toEqual(BY_VALUE);
    // #2146: a `mut` one keeps its pointer, or the write is lost
    expect(passed({ ...count, isConst: false }, copied).byValue).toBe(false);
  });

  it.each([
    ["pointer", "uint32_t*", false],
    ["pointer to const", "const uint32_t*", true],
  ] as const)("takes it through the typedef's %s", (by, type, typedefConst) => {
    for (const isConst of [true, false]) {
      expect(passed({ ...count, isConst }, { by, type })).toEqual({
        ...THROUGH_A_POINTER,
        typedefConst,
      });
    }
  });

  it("leaves a pointer to a function to the declaration", () => {
    const source = { type: TTypeUtils.createCallback("tick"), isArray: false };
    for (const taking of [undefined, { by: "function", type: null } as const]) {
      expect(passed({ ...source, isConst: true }, taking)).toEqual(BY_VALUE);
      // ADR-006: a `mut` one is the caller's variable, wired or not
      expect(passed({ ...source, isConst: false }, taking)).toEqual({
        ...BY_VALUE,
        byValue: false,
        argument: "reference",
      });
    }
  });

  it("is called through a callback value by its declaration alone", () => {
    const taking = { by: "pointer to const", type: "const uint32_t*" } as const;
    const read = { ...count, isConst: true };
    expect(passed(read, taking, true, ["msg"]).typedefPointer).toBe(true);
    expect(passed(read, taking, false, ["msg"])).toEqual(BY_VALUE);
  });
});

describe("ParameterPassing: a C string (#1609)", () => {
  const cstring = TTypeUtils.createExternal("cstring");

  // 1.4 records nothing for it: its own C type is the pointer (ADR-046)
  it.each([
    ["wired to none", undefined],
    ["wired to a C callback typedef", null],
  ])("is by value, read-only or mut, %s", (_case, taking) => {
    for (const isConst of [true, false]) {
      expect(
        passed({ type: cstring, isConst, isArray: false }, taking),
      ).toEqual(BY_VALUE);
    }
  });

  it("keeps an array of them as declared, wired or not", () => {
    for (const isConst of [true, false]) {
      const names = { type: cstring, isConst, isArray: true };
      expect(passed(names, undefined).typedefPointer).toBe(false);
      expect(passed(names, null)).toEqual(passed(names, undefined));
    }
  });
});
