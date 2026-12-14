import type ICStructSyntax from "./ICStructSyntax";

/**
 * A struct or union a field's type writes with no tag,
 * `struct { uint32_t hz; } timings;`, lowered whole so its members are read
 * as any struct's are (ADR-014, ADR-015)
 */
interface ICAnonymousStructSyntax {
  /**
   * The text the field's type names it by, `struct { uint32_t hz; }`, which
   * is the only name it has
   */
  readonly name: string;
  readonly struct: ICStructSyntax;
}

export default ICAnonymousStructSyntax;
