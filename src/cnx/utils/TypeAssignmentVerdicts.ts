import type TTypeAssignmentVerdict from "../types/TTypeAssignmentVerdict";

/** Why no conversion exists between a value and its place */
type TNoConversionReason = Extract<
  TTypeAssignmentVerdict,
  { kind: "noConversion" }
>["reason"];

/** Why a conversion exists only written as a cast */
type TNeedsCastReason = Extract<
  TTypeAssignmentVerdict,
  { kind: "needsCast" }
>["reason"];

/**
 * The verdicts `ValidTypeAssignment` and `ValidTypeCast` give (#1498), made
 * in one place so the two checks answer in one vocabulary
 */
class TypeAssignmentVerdicts {
  static readonly SAME: TTypeAssignmentVerdict = { kind: "same" };
  static readonly CONVERTS: TTypeAssignmentVerdict = { kind: "converts" };
  static readonly DECIDED_ELSEWHERE: TTypeAssignmentVerdict = {
    kind: "decidedElsewhere",
  };
  static readonly UNTYPED_VALUE: TTypeAssignmentVerdict = {
    kind: "untypedValue",
  };

  static noConversion(
    reason: TNoConversionReason,
    shape: ReadonlyArray<number | string> | null = null,
  ): TTypeAssignmentVerdict {
    return shape === null
      ? { kind: "noConversion", reason }
      : { kind: "noConversion", reason, shape };
  }

  static needsCast(reason: TNeedsCastReason): TTypeAssignmentVerdict {
    return { kind: "needsCast", reason };
  }
}

export default TypeAssignmentVerdicts;
