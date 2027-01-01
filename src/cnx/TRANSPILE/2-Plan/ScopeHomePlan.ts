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
import type IScopeHomeFacts from "../types/IScopeHomeFacts";
import type IScopeHomePlan from "./types/IScopeHomePlan";

class ScopeHomePlan {
  /**
   * The homes of the scopes `sourcePath` declares a later part of, where the
   * run writes the home, and where the files involved are written.
   *
   * @param writesHeader whether a file has a public interface, so a header
   */
  static factsOf(
    sourcePath: string,
    analysis: IAnalysis,
    writesHeader: (file: string) => boolean,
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
    return {
      homes,
      lastBlocks: ScopeHomePlan.lastBlocksOf(sourcePath, analysis, homes),
      sourceDirectories,
      ownSourceDirectory: dirname(own.source),
      laterPartHeaders: ScopeHomePlan.headersOf(
        sourcePath,
        analysis,
        analysis.program.laterPartFilesOf(sourcePath),
        dirname(own.source),
        writesHeader,
      ),
      ownHeader: writesHeader(sourcePath) ? own.header : null,
      reachPosition: ScopeHomePlan.reachPositionOf(sourcePath, analysis),
    };
  }

  /**
   * A file's place in the order 1.1 reached the run's files, each after the
   * files it includes: the order a scope's home and a forwarding function's
   * home (`ForwardingHomes`) are the first of. A file the order does not
   * list follows those it lists.
   */
  static reachPositionOf(sourcePath: string, analysis: IAnalysis): number {
    const reachOrder = analysis.discovery.reachOrder;
    const reached = reachOrder.indexOf(sourcePath);
    return reached === -1 ? reachOrder.length : reached;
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
    writesHeader: (file: string) => boolean,
  ): readonly string[] {
    return ScopeHomePlan.headersOf(
      sourcePath,
      analysis,
      analysis.program.earlierPartFilesOf(sourcePath),
      FileFacts.includesOf(analysis.discovery, sourcePath)
        .generatedHeaderDirectory,
      writesHeader,
    );
  }

  /**
   * The `#include` of the header of each of `files`, spelled from
   * `directory`: the files `sourcePath` names a declaration of with no
   * include of its own, a part of one of its scopes (ADR-016) or the home of
   * a forwarding function (ADR-029). A file `sourcePath` includes itself
   * already names its header, and one that writes no header has none to name.
   */
  static headersOf(
    sourcePath: string,
    analysis: IAnalysis,
    files: readonly string[],
    directory: string,
    writesHeader: (file: string) => boolean,
  ): readonly string[] {
    const includes = FileFacts.includesOf(analysis.discovery, sourcePath);
    const included = new Set(includes.resolutions.values());
    const lines: string[] = [];
    for (const part of files) {
      if (included.has(part) || !writesHeader(part)) {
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
  static homesOf(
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
   * The places, in the file's declarations, of the last block of each scope
   * whose every block this run writes from the file: the scope is written
   * there, once, where its last declaration stands. A scope the run writes
   * from more than one file has none: its home writes it from every part,
   * after the home's other declarations.
   */
  private static lastBlocksOf(
    sourcePath: string,
    analysis: IAnalysis,
    homes: ReadonlyMap<string, string>,
  ): ReadonlySet<number> {
    const last = new Map<string, number>();
    const file = AnalyzedFiles.fileOf(analysis, sourcePath);
    for (const [index, entry] of file.program.declarations.entries()) {
      const declaration = entry.declaration;
      if (declaration.kind !== "scope" || homes.has(declaration.name)) continue;
      const parts = analysis.program.partsOfScope(declaration.name);
      const holdsAnotherPart =
        parts?.home === sourcePath &&
        parts.files.some(
          (part) => part !== sourcePath && analysis.files.has(part),
        );
      if (!holdsAnotherPart) last.set(declaration.name, index);
    }
    return new Set(last.values());
  }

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
      lastBlocks: facts.lastBlocks,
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
