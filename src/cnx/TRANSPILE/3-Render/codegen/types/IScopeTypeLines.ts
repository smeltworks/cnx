/**
 * One struct, enum or bitmap of a scope as 2.3 wrote it, with what follows
 * it, and its place among the types of its scope (ADR-016, #2275).
 */
interface IScopeTypeLines {
  readonly kind: "enum" | "bitmap" | "struct";
  /** The type's transpiled C name, which its helpers follow */
  readonly cName: string;
  /**
   * A struct's place in the order C defines structs in, after every struct
   * it holds (2.2 reads it from 1.4). An enum and a bitmap hold nothing, and
   * keep the order they are declared in.
   */
  readonly rank: number;
  readonly lines: readonly string[];
}

export default IScopeTypeLines;
