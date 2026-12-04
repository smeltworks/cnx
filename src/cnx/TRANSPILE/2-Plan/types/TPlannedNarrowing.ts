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
   * converted to `cType`, whatever the read is written against. A field
   * wider than the enum's highest value needs is first clamped at `clampAt`,
   * that value; null for a field the enum fills.
   */
  | {
      readonly kind: "enum";
      readonly cType: string;
      readonly clampAt: number | null;
    };

export default TPlannedNarrowing;
