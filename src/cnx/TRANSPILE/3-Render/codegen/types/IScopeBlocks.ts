import type IScopeBlockLines from "./IScopeBlockLines";

/**
 * The blocks one file declares of one scope, as 2.3 wrote them, for the file
 * whose C holds the scope to write with those of its other parts (ADR-016,
 * #2275)
 */
interface IScopeBlocks {
  /** The scope's name, as written */
  readonly scope: string;
  /** In the order the file declares them */
  readonly blocks: readonly IScopeBlockLines[];
}

export default IScopeBlocks;
