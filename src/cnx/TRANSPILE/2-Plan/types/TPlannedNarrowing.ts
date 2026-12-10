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
   * read passes its bits through `cnx_clamp_enum` to the enum's nearest
   * member, by `runs`, the enum's run table, of `length` values, so the
   * conversion's operand is a call and never a composite expression (MISRA
   * C:2012 Rule 10.8). For a field the enum fills from 0 with no gap, the
   * clamp never changes the bits. A bit or a bit range of the
   * field (`s.MODE[0]`) is indexed out of the clamp's `uint32_t` result
   * itself, with `asEnum` false: converted first, the enum would be the
   * shift's operand (MISRA C:2012 Rule 10.1).
   */
  | {
      readonly kind: "enum";
      readonly cType: string;
      readonly runs: string;
      readonly length: number;
      readonly asEnum: boolean;
    };

export default TPlannedNarrowing;
