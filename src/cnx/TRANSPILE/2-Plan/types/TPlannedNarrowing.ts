/**
 * 2.2's decision for a value C promotes to `int` -- a bit read, a bitmap field
 * read or a character literal -- written against a narrower type (MISRA
 * C:2012 Rule 10.3): cast it to `cType`, or compare it `!= 0U` for a `bool`
 * (Rule 10.5)
 */
type TPlannedNarrowing =
  | { readonly kind: "cast"; readonly cType: string }
  | { readonly kind: "compare" }
  /**
   * ADR-034 (#2583): a bitmap field typed by an enum is read as the enum,
   * converted to `cType`, whatever the read is written against. Every such
   * read passes its bits through `cnx_clamp_enum` at `clampAt`, the enum's
   * highest value, so the conversion's operand is a call and never a
   * composite expression (MISRA C:2012 Rule 10.8). For a field the enum
   * fills, the clamp never changes the bits.
   */
  | {
      readonly kind: "enum";
      readonly cType: string;
      readonly clampAt: number;
    };

export default TPlannedNarrowing;
