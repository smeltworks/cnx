import type IEmissionPlan from "../../../../types/IEmissionPlan";
import type IMovedScopePart from "./IMovedScopePart";
import type IScopeBlocks from "./IScopeBlocks";

/**
 * One file's C as 2.3 wrote it from the file's plan, before the run's files
 * are put together: `SourceRenderer` writes each file's text from these, and
 * the later parts of a scope into its home (ADR-016, #2275).
 */
interface ISourceParts {
  readonly sourcePath: string;
  readonly cppMode: boolean;
  /** The C types 2.2 planned headers for (#1991) */
  readonly cTypes: ReadonlySet<string>;
  /** The file's own header and its `#include`s, as the C writes them */
  readonly includes: readonly string[];
  /** The preprocessor directives that follow the includes */
  readonly directives: readonly string[];
  /** The helpers and system includes 2.2 planned for the whole file */
  readonly head: IEmissionPlan;
  /** False when every declaration of the file is written into another file's C */
  readonly keepsDeclarations: boolean;
  /**
   * The declarations this file's own C holds, but for the scopes it holds
   * later parts of
   */
  readonly declarations: readonly string[];
  /**
   * The functions whose callback typedefs (ADR-029) `declarations` writes: a
   * later part of a scope this file is the home of does not write them again
   */
  readonly callbackTypedefs: readonly string[];
  /**
   * The blocks of each scope this file is the home of where the run writes
   * a later part into its C. The scope is written once, after the file's
   * declarations, from every part.
   */
  readonly heldScopes: readonly IScopeBlocks[];
  /** The blocks of scopes whose home is another file, one entry per home */
  readonly movedParts: readonly IMovedScopePart[];
  /**
   * The file's place in the order 1.1 reached the run's files, as 2.2
   * planned it: a home holds its later parts in that order
   */
  readonly reachPosition: number;
}

export default ISourceParts;
