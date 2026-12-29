import type ISourceGraph from "../../1-Discover/types/ISourceGraph";
import type IFileIncludes from "../../1-Discover/types/IFileIncludes";
import type IOutputPaths from "../../1-Discover/types/IOutputPaths";
import type IHeaderMacroDump from "./IHeaderMacroDump";
import type IFrameworkCalls from "./IFrameworkCalls";
import type IFrameworkDefinition from "./IFrameworkDefinition";

/**
 * The run's facts the passes after 1.2 read: 1.1's anchor, settings and header
 * texts, and what 1.2 settled from the headers it read with the target's
 * compiler (#1713) -- the run's mode, that mode's include spellings and output
 * paths, and each cnx file's header macro dump.
 */
type TRunFacts = Pick<
  ISourceGraph,
  "anchor" | "run" | "headerTexts" | "reachOrder"
> & {
  readonly cppMode: boolean;
  readonly includes: ReadonlyMap<string, IFileIncludes>;
  readonly outputs: ReadonlyMap<string, IOutputPaths>;
  readonly headerMacroDumps: ReadonlyMap<string, IHeaderMacroDump>;
  /** ADR-015: what the files the build compiles call of the program's functions */
  readonly frameworkCalls: IFrameworkCalls;
  /**
   * ADR-010: each file the build compiles that defines a function by one of
   * the program's names, which an error's help names
   */
  readonly frameworkDefinitions: readonly IFrameworkDefinition[];
};

export default TRunFacts;
