import AsIncludedUnit from "./AsIncludedUnit";
import LineMarkers from "./LineMarkers";
import WrittenHeaderText from "./WrittenHeaderText";
import type IHeaderPreprocessor from "./types/IHeaderPreprocessor";
import type IPreprocessOptions from "./types/IPreprocessOptions";
import type IPreprocessResult from "./types/IPreprocessResult";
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
    graph: Pick<ISourceGraph, "writtenHeaders" | "headerTexts">,
  ): IHeaderPreprocessor {
    if (graph.writtenHeaders.includers.size === 0) return inner;
    return new WrittenHeaderPreprocessor(
      inner,
      WrittenHeaderText.of(graph.writtenHeaders, graph.headerTexts),
    );
  }

  isAvailable(): boolean {
    return this.inner.isAvailable();
  }

  compilerPath(): string | null {
    return this.inner.compilerPath();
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
