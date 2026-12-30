/**
 * ADR-016 (#2275): the scope blocks of a file whose C another file holds,
 * and what that file includes for them.
 *
 * The blocks are written where the file's names resolve and placed in the
 * scope's home, so the home needs what the file's own C included: each of its
 * `#include`s, and its own header for the declarations the blocks name that
 * stay in the file. A line spelled relative to the file that wrote it is
 * spelled again from where the home's C is written (#2272).
 */
import { dirname } from "node:path";
import AnalyzedFiles from "../1-Analyze/AnalyzedFiles";
import type IAnalysis from "../1-Analyze/types/IAnalysis";
import type IFileIncludes from "../../PARSE/1-Discover/types/IFileIncludes";
import FileFacts from "../../utils/FileFacts";
import IncludeDirectiveText from "../../utils/IncludeDirectiveText";
import IncludePath from "../../utils/IncludePath";
import PublicInterface from "./PublicInterface";
import type IScopeHomeFacts from "../types/IScopeHomeFacts";
import type IScopeHomePlan from "./types/IScopeHomePlan";

class ScopeHomePlan {
  /**
   * The homes of the scopes `sourcePath` declares a later part of, where the
   * run writes the home, and where the files involved are written.
   *
   * @param writesHeader whether the file has a public interface, so a header
   */
  static factsOf(
    sourcePath: string,
    analysis: IAnalysis,
    writesHeader: boolean,
  ): IScopeHomeFacts {
    const own = FileFacts.outputsOf(analysis.discovery, sourcePath);
    const homes = ScopeHomePlan.homesOf(sourcePath, analysis);
    const sourceDirectories = new Map<string, string>();
    for (const home of homes.values()) {
      sourceDirectories.set(
        home,
        dirname(FileFacts.outputsOf(analysis.discovery, home).source),
      );
    }
    const reachOrder = analysis.discovery.reachOrder;
    const reached = reachOrder.indexOf(sourcePath);
    return {
      homes,
      functionsApart: ScopeHomePlan.functionsApartOf(
        sourcePath,
        analysis,
        homes,
      ),
      sourceDirectories,
      ownSourceDirectory: dirname(own.source),
      laterPartHeaders: ScopeHomePlan.partHeaders(
        sourcePath,
        analysis,
        analysis.program.laterPartFilesOf(sourcePath),
        dirname(own.source),
      ),
      ownHeader: writesHeader ? own.header : null,
      reachPosition: reached === -1 ? reachOrder.length : reached,
    };
  }

  /**
   * The `#include` of the header of each file that declares an earlier part
   * of a scope `sourcePath` declares a part of, as the file's own header
   * writes it. The file sees those parts' members with no include of its own
   * (ADR-016), so its header and the C that includes it name what only
   * their headers declare. A file it includes itself already names its
   * header, and one that writes none has none to name.
   */
  static earlierPartHeaders(
    sourcePath: string,
    analysis: IAnalysis,
  ): readonly string[] {
    return ScopeHomePlan.partHeaders(
      sourcePath,
      analysis,
      analysis.program.earlierPartFilesOf(sourcePath),
      FileFacts.includesOf(analysis.discovery, sourcePath)
        .generatedHeaderDirectory,
    );
  }

  /**
   * The `#include` of the header of each of `partFiles`, spelled from
   * `directory`. A file `sourcePath` includes itself already names its
   * header, and one that writes no header has none to name.
   */
  private static partHeaders(
    sourcePath: string,
    analysis: IAnalysis,
    partFiles: readonly string[],
    directory: string,
  ): readonly string[] {
    const includes = FileFacts.includesOf(analysis.discovery, sourcePath);
    const included = new Set(includes.resolutions.values());
    const lines: string[] = [];
    for (const part of partFiles) {
      if (
        included.has(part) ||
        !PublicInterface.writesHeader(analysis.program.exportsOf(part))
      ) {
        continue;
      }
      const header = FileFacts.outputsOf(analysis.discovery, part).header;
      lines.push(`#include "${IncludePath.relative(directory, header)}"`);
    }
    return lines;
  }

  /**
   * By scope name, the home of each scope the file declares a later part of.
   * A home the run does not write holds nothing, so the part stays in its
   * own file: a run of one source writes that source alone.
   */
  private static homesOf(
    sourcePath: string,
    analysis: IAnalysis,
  ): ReadonlyMap<string, string> {
    const homes = new Map<string, string>();
    const file = AnalyzedFiles.fileOf(analysis, sourcePath);
    for (const { declaration } of file.program.declarations) {
      if (declaration.kind !== "scope") continue;
      const home = analysis.program.partsOfScope(declaration.name)?.home;
      if (
        home !== undefined &&
        home !== sourcePath &&
        analysis.files.has(home)
      ) {
        homes.set(declaration.name, home);
      }
    }
    return homes;
  }

  /**
   * The scopes of the file whose blocks are written as storage, then
   * functions, where C needs the storage first:
   *
   * - a scope this run writes from more than one file, since a function
   *   names a variable that any part declares: one the file declares a later
   *   part of, or is the home of where the run writes another part;
   * - a scope in which the file declares a variable or a register below a
   *   function, since a function names a variable wherever its scope
   *   declares it;
   * - a scope in which a function calls a private function the file defines
   *   below the call (ADR-030), which 1.4 settled: the private function has
   *   no header, so it is declared with the storage, above every function.
   */
  private static functionsApartOf(
    sourcePath: string,
    analysis: IAnalysis,
    homes: ReadonlyMap<string, string>,
  ): ReadonlySet<string> {
    const apart = new Set(homes.keys());
    const hasFunction = new Set<string>();
    const file = AnalyzedFiles.fileOf(analysis, sourcePath);
    const calledAhead = analysis.program.scopesCalledAheadIn(sourcePath);
    for (const { declaration } of file.program.declarations) {
      if (declaration.kind !== "scope") continue;
      if (calledAhead.has(analysis.program.scopePathOf(declaration.name))) {
        apart.add(declaration.name);
      }
      for (const member of declaration.members) {
        const kind = member.declaration.kind;
        if (kind === "function") {
          hasFunction.add(declaration.name);
        } else if (
          hasFunction.has(declaration.name) &&
          ScopeHomePlan.STORAGE_KINDS.has(kind)
        ) {
          apart.add(declaration.name);
        }
      }
      const parts = analysis.program.partsOfScope(declaration.name);
      if (parts?.home !== sourcePath) continue;
      const writesAnotherPart = parts.files.some(
        (part) => part !== sourcePath && analysis.files.has(part),
      );
      if (writesAnotherPart) apart.add(declaration.name);
    }
    return apart;
  }

  /** The scope members that are storage: a variable, a register, its layout */
  private static readonly STORAGE_KINDS: ReadonlySet<string> = new Set([
    "variableDeclaration",
    "constructorDeclaration",
    "register",
  ]);

  /**
   * @param written the file's `#include`s as the author wrote them
   * @param lines the same includes as the file's own C writes them
   */
  static of(
    facts: IScopeHomeFacts,
    includes: IFileIncludes,
    written: readonly string[],
    lines: readonly string[],
  ): IScopeHomePlan {
    const byHome = new Map<string, readonly string[]>();
    for (const [home, directory] of facts.sourceDirectories) {
      const spelled = written.map((text, index) =>
        ScopeHomePlan.spelledFrom(
          directory,
          facts,
          includes,
          text,
          lines[index],
        ),
      );
      if (facts.ownHeader !== null) {
        spelled.push(
          `#include "${IncludePath.relative(directory, facts.ownHeader)}"`,
        );
      }
      byHome.set(home, spelled);
    }
    return {
      homes: facts.homes,
      functionsApart: facts.functionsApart,
      laterPartHeaders: facts.laterPartHeaders,
      includes: byHome,
      reachPosition: facts.reachPosition,
    };
  }

  /**
   * One of the file's includes as the home's C writes it. A line that is
   * valid from anywhere is the file's own; one 1.1 spelled relative to the
   * file's generated C names its target again from the home's directory.
   */
  private static spelledFrom(
    directory: string,
    facts: IScopeHomeFacts,
    includes: IFileIncludes,
    written: string,
    line: string,
  ): string {
    if (directory === facts.ownSourceDirectory) return line;
    const spec = IncludeDirectiveText.split(written);
    if (spec === null) return line;
    const target = includes.resolutions.get(IncludeDirectiveText.join(spec));
    if (target === null || target === undefined) return line;
    const named = includes.writerRelativeIncludes.get(target);
    return named === undefined
      ? line
      : `#include "${IncludePath.relative(directory, named)}"`;
  }
}

export default ScopeHomePlan;
