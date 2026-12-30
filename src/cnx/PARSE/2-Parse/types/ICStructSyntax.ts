import type ICFieldSyntax from "./ICFieldSyntax";
import type ICEnumSyntax from "./ICEnumSyntax";

interface ICStructSyntax {
  readonly tag: string | null;
  readonly isUnion: boolean;
  /** Whether a field is a bit-field (`uint32_t a : 3`), which C packs */
  readonly hasBitField: boolean;
  /**
   * A member the struct holds that `fields` does not list as one of its own
   * parts: one with no name, `union { ... };` (#1975 review), whose members
   * `fields` lists in its place (#2766); or one the header writes through a
   * macro it leaves unexpanded, or one that did not parse. Its fields are
   * then not the struct's parts, and do not sum to its length.
   */
  readonly hasUnrecordedMember: boolean;
  readonly hasBody: boolean;
  readonly fields: readonly ICFieldSyntax[];
  /**
   * #2510 review: each enum its body defines, a nested struct's too, whose
   * constants C gives file scope (`struct P { enum { N = 3 } kind; };`
   * declares `N`)
   */
  readonly enums: readonly ICEnumSyntax[];
}

export default ICStructSyntax;
