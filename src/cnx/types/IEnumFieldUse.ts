import type IBitmapFieldTarget from "./IBitmapFieldTarget";
import type TEnumFieldUse from "./TEnumFieldUse";

/**
 * ADR-034 (#2583): a bitmap field typed by an enum that a chain step names,
 * and what the chain does with it. The typer records it on the step once, and
 * every rule that asks reads it there: E0428 and E0952 in 2.1, the clamp
 * helper and the bit read's narrowing in 2.2.
 */
interface IEnumFieldUse {
  readonly field: IBitmapFieldTarget;
  readonly enumType: string;
  readonly use: TEnumFieldUse;
}

export default IEnumFieldUse;
