import { describe, expect, it } from "vitest";
import ArgumentForm from "../ArgumentForm";
import type IArgumentPassing from "../types/IArgumentPassing";
import type IPlannedArgument from "../types/IPlannedArgument";
import type TArgumentForm from "../types/TArgumentForm";
import type TCArgumentForm from "../types/TCArgumentForm";

const PASSING = { param: undefined } as unknown as IArgumentPassing;

function planned(
  form: TArgumentForm | null,
  cForm: TCArgumentForm | null,
): IPlannedArgument {
  return {
    passing: PASSING,
    form,
    cForm,
    enumCast: null,
    passedTypeCast: null,
  };
}

describe("ArgumentForm.passesItsObject (#1414)", () => {
  // ADR-049: an argument the callee is handed the object of is no load, so an
  // atomic one is passed as `&wide`, never as `&<load>(&wide)`
  it.each<[string, IPlannedArgument, boolean]>([
    ["a C pointer parameter's address", planned(null, "address-of"), true],
    [
      "a name bound by reference",
      planned({ kind: "identifier", address: false }, null),
      true,
    ],
    [
      "a name by its address",
      planned({ kind: "identifier", address: true }, null),
      true,
    ],
    [
      "an lvalue",
      planned({ kind: "lvalue", cast: null, address: true }, null),
      true,
    ],
    ["a C argument as written", planned(null, "as-written"), false],
    [
      "a value",
      planned({ kind: "rvalue", compoundLiteral: null }, null),
      false,
    ],
    [
      "a value through a temporary",
      planned({ kind: "member-temp", cType: "uint64_t" }, null),
      false,
    ],
    ["a value passed by value", planned(null, null), false],
  ])("%s", (_what, argument, expected) => {
    expect(ArgumentForm.passesItsObject(argument)).toBe(expected);
  });
});
