import type IScopeTypeLines from "./IScopeTypeLines";

/**
 * One block of a scope as 2.3 wrote it, as lines by what they are (ADR-016,
 * #2275). A scope is written once in the C that holds it, from every block
 * of every part: its types, its variables, then its functions, private
 * before public.
 */
interface IScopeBlockLines {
  /** The comments that stand above the block in its source */
  readonly comments: readonly string[];
  /**
   * The callback typedefs (ADR-029) of the file the block is in, where
   * another file's C holds the block: they stand above the scope's types
   */
  readonly typedefs: readonly string[];
  /**
   * The block's structs, enums and bitmaps, in the order it declares them.
   * The scope's are written in the order C needs, whatever block has them.
   */
  readonly types: readonly IScopeTypeLines[];
  /**
   * The declarations of the block's private functions: no header declares
   * them, a variable of the scope may hold a function's address, and any
   * function of the scope may call them
   */
  readonly prototypes: readonly string[];
  /** The block's variables and registers, in the order it declares them */
  readonly variables: readonly string[];
  /** The definitions of the block's private functions */
  readonly privateFunctions: readonly string[];
  /** The definitions of the block's public functions */
  readonly publicFunctions: readonly string[];
}

export default IScopeBlockLines;
