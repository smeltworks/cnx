import type IChainStep from "../types/IChainStep";
import type IBitmapFieldProjection from "../types/IBitmapFieldProjection";
import type IBitmapFieldTarget from "../types/IBitmapFieldTarget";
import type TEnumFieldUse from "../types/TEnumFieldUse";
import type IEnumFieldUse from "../types/IEnumFieldUse";
import LengthProperty from "./LengthProperty";

/** The parts of a step that say which field it names and what follows it */
type TFieldStep = Pick<
  IChainStep,
  "before" | "member" | "property" | "subscript"
>;

/**
 * ADR-034: whether an assignment target's final step is a field the bitmap
 * declares -- a `.field` read off a bitmap value, or off a register member a
 * bitmap types -- as the one operand typer typed the chain. The one answer for
 * every rule that asks: the classifier routing the write, its handlers, and
 * E0857 rejecting a compound operator on it (#2159). A field the bitmap does
 * not declare is no field of it, so E0882 reports it, not E0857.
 */
class BitmapFieldStep {
  /** The bitmap field a final step names, or null when it names none */
  static fieldOf(
    step: TFieldStep | undefined,
    bitmapFields: ReadonlyMap<
      string,
      ReadonlyMap<string, IBitmapFieldProjection>
    >,
  ): IBitmapFieldTarget | null {
    const fieldName = step?.member;
    if (!fieldName || step.property !== null) {
      return null;
    }
    const before = step.before;
    if (!before?.bitmapTypeName || before.dimensions.length !== 0) {
      return null;
    }
    const layout = bitmapFields.get(before.bitmapTypeName)?.get(fieldName);
    return layout === undefined
      ? null
      : { bitmapType: before.bitmapTypeName, fieldName, layout };
  }

  /**
   * ADR-034 (#2583): the field typed by an enum that `steps[index]` names,
   * and what the chain does with it, judged by the steps after it. Null when
   * the step names no such field. The typer asks it once per step and records
   * the answer as `IChainStep.enumField`; every rule reads it there.
   */
  static enumFieldUse(
    steps: ReadonlyArray<TFieldStep>,
    index: number,
    bitmapFields: ReadonlyMap<
      string,
      ReadonlyMap<string, IBitmapFieldProjection>
    >,
  ): IEnumFieldUse | null {
    const field = BitmapFieldStep.fieldOf(steps[index], bitmapFields);
    const enumType = field?.layout.enumType ?? null;
    if (field === null || enumType === null) return null;
    return {
      field,
      enumType,
      use: BitmapFieldStep.useAfter(steps[index + 1], steps[index + 2]),
    };
  }

  /**
   * A field measured is a length. A subscript of it measured by its type or
   * memory is a length too, the compiler's number, and one measured by its
   * value, or not measured, reads its bits.
   */
  private static useAfter(
    next: TFieldStep | undefined,
    measured: TFieldStep | undefined,
  ): TEnumFieldUse {
    if (next?.property != null) return "length";
    if (next?.subscript == null) return "value";
    const property = measured?.property ?? null;
    return property !== null && LengthProperty.parse(property)?.kind !== "value"
      ? "length"
      : "bits";
  }

  /**
   * ADR-007/034: whether a final step writes some of the bits of the value
   * before it -- a bit index, a bit range, or `field`, the bitmap field it
   * names. The one answer for the rules that treat those writes alike.
   */
  static writesBits(
    step: IChainStep | undefined,
    field: IBitmapFieldTarget | null,
  ): boolean {
    return step?.subscript === "bit_range" || field !== null;
  }

  /**
   * Whether a final step writing bits (`writesBits`) writes exactly one: a
   * subscript one bit long (ADR-007 §1), or a one-bit field. The one answer for the value's C type
   * (`bool`), E0872's wording, and the rendered form. A one-bit field typed
   * by an enum holds the enum, not a `bool` (ADR-034, #2583). Read off the
   * typer's step, which folds the length each time it types the chain
   * (#2627); how many bits are written is `SubscriptWidth.written`'s stored
   * answer.
   */
  static writesOneBit(
    step: IChainStep | undefined,
    field: IBitmapFieldTarget | null,
  ): boolean {
    if (field !== null) {
      return field.layout.width === 1 && field.layout.enumType === null;
    }
    const bits = step?.subscript === "bit_range" ? step.after?.form : null;
    return bits?.kind === "bitRange" && bits.width === 1;
  }

  /**
   * How many bits the value a final step writes into holds: the type before
   * the step, as the typer typed it. A width known only at run time is judged
   * across it (ADR-072 Part 2). The one answer for E0872 in 2.1 and the direct
   * store's assertion in 2.3 (third review of #2604).
   */
  static storageWidth(step: IChainStep | undefined): number | null {
    return step?.before?.bitWidth ?? null;
  }
}

export default BitmapFieldStep;
