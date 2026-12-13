/** What `StructDefault` reads to decide a struct's ADR-029 default (#1283). */
interface IStructDefaultFacts {
  /** Struct C name -> field name -> field type C name, in declaration order. */
  readonly structFields: ReadonlyMap<string, ReadonlyMap<string, string>>;
  /** ADR-029: is this type name a function used as a type? */
  /**
   * #1984: whether 1.4 settled this field's type (or its element's) as a
   * callback -- read from the struct's symbol, never from the type's name.
   */
  readonly isCallbackField: (structName: string, fieldName: string) => boolean;
  /** ADR-017 / #1971: an enum's zero enumerator, or null for a non-enum. */
  readonly enumZeroOf: (typeName: string) => string | null;
  /** ADR-034 (#2583): a bitmap's default (`BitmapDefault`), or null when it is 0 */
  readonly bitmapDefaultOf: (typeName: string) => string | null;
  /**
   * ADR-044 (#2602): where a bounded field starts when its bounds exclude 0
   * (`OverflowBounds.start`), as decimal digits; null for any other field
   */
  readonly boundedStartOf: (
    structName: string,
    fieldName: string,
  ) => string | null;
}

export default IStructDefaultFacts;
