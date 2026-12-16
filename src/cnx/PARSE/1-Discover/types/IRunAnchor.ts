import type PathResolver from "../PathResolver";
import type IAnchorFacts from "./IAnchorFacts";
import type ICompileCommand from "./ICompileCommand";

/**
 * Where a run is anchored (#1719): every fact that follows from the location of
 * the run's own root, rather than from anything one file says.
 *
 * A files run is anchored at its `input`; a source run where its text lives.
 * These were derived once, from `config.input`, when the class was built -- and
 * the editor builds it with an empty `input`, so its preview was anchored at
 * the parent of the process's cwd: its `#include`s and guards changed with the
 * cwd, and it never read the project's `compile_commands.json`.
 *
 * Its facts are `IAnchorFacts`, which the `SourceGraph` carries. What this adds
 * is what only 1.1 and the orchestrator use: the anchor's own path and include
 * directories, and the services the compile database picks.
 */
interface IRunAnchor extends IAnchorFacts {
  /** The anchor, resolved: the input, or where the source run's text lives. */
  readonly path: string;

  /** The caller's include directories, then the compile database's. */
  readonly includeDirs: readonly string[];

  /** The compiler the compile database names, which picks the toolchain. */
  readonly compiler: string | null;

  /**
   * The plain-char signedness flag the compile database's selected driver
   * set in its own commands: the token that decides ADR-049's `char_signed`
   * fact for the configured compiler's probe (#1542 ruling 10), null when
   * those commands set neither.
   */
  readonly charFlag: string | null;

  /** ADR-015: each file the compile database builds, and how */
  readonly compileCommands: readonly ICompileCommand[];

  /**
   * When the compile database these were read from was written ("none" for
   * no database), so a later run reads it again once it changes; "" with no
   * project root
   */
  readonly databaseStamp: string;

  readonly pathResolver: PathResolver;
}

export default IRunAnchor;
