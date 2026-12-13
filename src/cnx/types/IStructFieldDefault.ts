/** One field of a struct whose ADR-029 default is not zero (#1283). */
type TFieldDefault =
  | { readonly kind: "callback"; readonly functionName: string }
  | { readonly kind: "enum"; readonly enumerator: string }
  /** ADR-034 (#2583): a bitmap with an enum-typed field, as a `U` literal */
  | { readonly kind: "bitmap"; readonly literal: string }
  | { readonly kind: "struct"; readonly structName: string }
  /**
   * ADR-044 (#2602): a bounded field whose bounds exclude 0 starts at its
   * low, as decimal digits (`OverflowBounds.start`)
   */
  | { readonly kind: "bounded"; readonly digits: string };

interface IStructFieldDefault {
  readonly fieldName: string;
  readonly value: TFieldDefault;
}

export default IStructFieldDefault;
