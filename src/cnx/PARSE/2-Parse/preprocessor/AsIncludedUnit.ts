import { dirname, extname, resolve } from "node:path";

import type IHeaderPreprocessor from "./types/IHeaderPreprocessor";
import type IPreprocessOptions from "./types/IPreprocessOptions";
import type IPreprocessResult from "./types/IPreprocessResult";

/**
 * #1844: a header preprocessed as a build meets it -- `#include`d from a
 * one-line main file on standard input -- so `#pragma once` and
 * `#include_next` behave as they do in a compile.
 */
class AsIncludedUnit {
  /**
   * `filePath` preprocessed by `preprocessor` through the unit that includes
   * it, the result naming the file; null when the file is read as the main
   * file instead
   */
  static async read(
    preprocessor: Pick<IHeaderPreprocessor, "preprocessString">,
    filePath: string,
    options: IPreprocessOptions,
  ): Promise<IPreprocessResult | null> {
    const unit = AsIncludedUnit._of(filePath, options);
    if (unit === null) return null;
    const result = await preprocessor.preprocessString(
      unit.content,
      unit.filename,
      unit.options,
    );
    result.originalFile = filePath;
    return result;
  }

  /**
   * The unit that includes `filePath`, its name, and the options it is read
   * with; null when the file is read as the main file instead: when that is
   * what is asked, or when its path holds a `"`, which a quoted include
   * cannot spell.
   */
  private static _of(
    filePath: string,
    options: IPreprocessOptions,
  ): {
    readonly content: string;
    readonly filename: string;
    readonly options: IPreprocessOptions;
  } | null {
    if (options.asIncluded !== true || filePath.includes('"')) return null;
    return {
      content: `#include "${resolve(filePath)}"\n`,
      filename: `cnx-include${extname(filePath)}`,
      // The file's own directory stays on the path, as for a main file
      options: {
        ...options,
        asIncluded: undefined,
        includePaths: [...(options.includePaths ?? []), dirname(filePath)],
      },
    };
  }
}

export default AsIncludedUnit;
