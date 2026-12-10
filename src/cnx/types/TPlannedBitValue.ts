import type TPostfixOpSyntax from "./syntax/TPostfixOpSyntax";

/**
 * #2483: what 2.2 knows of the bits a `<-` bit write stores, so the write
 * masks them once
 */
type TPlannedBitValue =
  /** A bit range no wider than the target: the write masks it, at `width` */
  | {
      readonly kind: "range";
      readonly op: TPostfixOpSyntax;
      readonly width: number;
    }
  /** An integer literal the target holds: written as it is */
  | { readonly kind: "fits" }
  /**
   * ADR-034 (#2583): a member of the enum typing the field, written as its
   * number -- `GpioMode.Output` as `1U`, the C an integer literal gives
   */
  | { readonly kind: "enumMember"; readonly value: number }
  /**
   * ADR-034 (#2583): any other value of the enum typing the field, converted
   * to an unsigned integer before it is masked (MISRA C:2012 Rule 10.1)
   */
  | { readonly kind: "enum" };

export default TPlannedBitValue;
