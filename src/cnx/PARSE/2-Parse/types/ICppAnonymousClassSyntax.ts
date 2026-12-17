import type ICppClassSyntax from "./ICppClassSyntax";

/**
 * A class a member's type writes with no name, `struct { int32_t a; } inner;`,
 * lowered whole so its members are read as a named class's are (ADR-015)
 */
interface ICppAnonymousClassSyntax {
  /**
   * The text the member's type names it by, `struct { int32_t a; }`, which is
   * the only name it has
   */
  readonly name: string;
  readonly class: ICppClassSyntax;
}

export default ICppAnonymousClassSyntax;
