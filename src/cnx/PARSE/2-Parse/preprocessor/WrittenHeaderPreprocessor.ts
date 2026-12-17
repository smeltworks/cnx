import { resolve } from "node:path";

import AsIncludedUnit from "./AsIncludedUnit";
import LineMarkers from "./LineMarkers";
import WrittenHeaderText from "./WrittenHeaderText";
import type IHeaderPreprocessor from "./types/IHeaderPreprocessor";
import type IPreprocessOptions from "./types/IPreprocessOptions";
import type IPreprocessResult from "./types/IPreprocessResult";
import type IUnitRun from "./types/IUnitRun";
import type ICompilerCandidate from "../../../types/ICompilerCandidate";
import type IFrameworkCalls from "../types/IFrameworkCalls";
import type TUnitReading from "../types/TUnitReading";
import type IByOutputMode from "../../1-Discover/types/IByOutputMode";
import type IFileIncludes from "../../1-Discover/types/IFileIncludes";
import type ISourceGraph from "../../1-Discover/types/ISourceGraph";

/**
 * #2745: the compiler 1.2 reads headers with, in a run where a header includes
 * one the run writes. Such a header holds whatever an earlier run left at its
 * path, or nothing, so no compile may open it: each header whose includes
 * reach one is handed to the compiler as text (`WrittenHeaderText`), with the
 * include left out, and the compile reads the header the same way whether or
 * not the run has written its outputs before, and whatever they held.
 *
 * `-imacros` of such a header cannot name a file, so the text is read in a
 * region before the unit's own, and the region's output is cut away, as
 * `-imacros` discards its files' output.
 *
 * What it cannot hand over as text, the compiler opens as before: an include
 * a macro names, or a header read as the main file, which a production read
 * never asks for. A compile that opens a header the run writes fails, so a
 * read cannot depend on a file the run is about to replace.
 */
class WrittenHeaderPreprocessor implements IHeaderPreprocessor {
  private constructor(
    private readonly inner: IHeaderPreprocessor,
    private readonly text: WrittenHeaderText,
  ) {}

  /** `inner`, as the run reads headers with it */
  static around(
    inner: IHeaderPreprocessor,
    graph: Pick<
      ISourceGraph,
      "writtenHeaders" | "headerTexts" | "headerUnit"
    > & {
      readonly includes: IByOutputMode<
        ReadonlyMap<string, Pick<IFileIncludes, "resolutions">>
      >;
    },
  ): IHeaderPreprocessor {
    if (!WrittenHeaderPreprocessor._includesWritten(graph)) return inner;
    return new WrittenHeaderPreprocessor(
      inner,
      WrittenHeaderText.of(graph.writtenHeaders, graph.headerTexts),
    );
  }

  /**
   * Whether text the run hands a compile includes a header the run writes:
   * a header 1.1 read includes one, or a `.cnx` file does, whose include the
   * unit hands the compiler as its own. Either way the compile would open
   * whatever is at that path, or, before a run has written it, a header of
   * the same name later on the search path.
   */
  private static _includesWritten(
    graph: Pick<ISourceGraph, "writtenHeaders" | "headerUnit"> & {
      readonly includes: IByOutputMode<
        ReadonlyMap<string, Pick<IFileIncludes, "resolutions">>
      >;
    },
  ): boolean {
    if (graph.writtenHeaders.includers.size > 0) return true;
    const written = new Set(
      graph.writtenHeaders.paths.map((path) => resolve(path)),
    );
    return [
      graph.headerUnit.resolutions,
      ...[...graph.includes.c.values(), ...graph.includes.cpp.values()].map(
        (file) => file.resolutions,
      ),
    ].some((resolutions) =>
      [...resolutions.values()].some(
        (target) => target !== null && written.has(resolve(target)),
      ),
    );
  }

  isAvailable(): boolean {
    return this.inner.isAvailable();
  }

  compilerPath(): string | null {
    return this.inner.compilerPath();
  }

  compilersFound(): readonly ICompilerCandidate[] {
    return this.inner.compilersFound();
  }

  /** A file the build compiles is read as the build reads it, adding nothing */
  readUnit(
    unit: IUnitRun,
    read: (content: string) => IFrameworkCalls | string,
  ): Promise<TUnitReading> {
    return this.inner.readUnit(unit, read);
  }

  /**
   * Whether the compiler finds a header a `.cnx` file includes: a header the
   * run writes is never one, since a `.cnx` include names the `.cnx` file
   */
  missingIncludes(
    specs: readonly string[],
    options?: IPreprocessOptions,
  ): Promise<readonly string[] | null> {
    return this.inner.missingIncludes(specs, options);
  }

  async preprocess(
    filePath: string,
    options: IPreprocessOptions = {},
  ): Promise<IPreprocessResult> {
    const asIncluded = await AsIncludedUnit.read(this, filePath, options);
    return (
      asIncluded ??
      this._checked(
        await this.inner.preprocess(filePath, {
          ...options,
          includeResolutions: undefined,
        }),
      )
    );
  }

  async preprocessString(
    content: string,
    filename: string,
    options: IPreprocessOptions = {},
  ): Promise<IPreprocessResult> {
    const unit = this.text.unit(content, options.includeResolutions) ?? content;
    const plain = { ...options, includeResolutions: undefined };
    const region =
      options.imacros === undefined
        ? null
        : this.text.macroRegion(options.imacros);
    if (region === null) {
      return this._checked(
        await this.inner.preprocessString(unit, filename, plain),
      );
    }
    const result = this._checked(
      await this.inner.preprocessString(region + unit, filename, {
        ...plain,
        imacros: undefined,
        keepLineDirectives: true,
      }),
    );
    const own = LineMarkers.withoutRegion(
      result.content,
      WrittenHeaderText.MACRO_REGION,
    );
    result.content =
      options.keepLineDirectives === false ? LineMarkers.strip(own) : own;
    return result;
  }

  /**
   * `result` with the guards the text defined blanked in place; a failure
   * when the compile opened a header the run writes
   */
  private _checked(result: IPreprocessResult): IPreprocessResult {
    if (!result.success) return result;
    const opened = [...LineMarkers.byFile(result.content).keys()].find((path) =>
      this.text.isWritten(path),
    );
    if (opened !== undefined) {
      return {
        ...result,
        content: "",
        success: false,
        error: `a compile opened ${opened}, which this run writes: an include that names it through a macro reads whatever an earlier run left there`,
      };
    }
    result.content = result.content
      .split("\n")
      .map((line) => (WrittenHeaderText.ONCE_GUARD.test(line) ? "" : line))
      .join("\n");
    return result;
  }
}

export default WrittenHeaderPreprocessor;
