/**
 * #1688: each cnx file's header macros, as the preprocessor's dump of that
 * file's own C includes -- so a file sees the macros C sees for it, system
 * headers and compiler builtins included, and no other file's (#1881).
 *
 * #1713: run in 1.2, with the compiler of the run's target, once 1.2 has
 * chosen it (owner ruling 2026-10-16: running the compiler over the headers
 * is not discovery's). #1991 had moved it from the host into 1.1.
 */
import { availableParallelism } from "node:os";

import ConcurrencyLimit from "../../utils/ConcurrencyLimit";
import ExternalDeclarationOracle from "./preprocessor/ExternalDeclarationOracle";
import HeaderFileKeys from "./HeaderFileKeys";
import MacroExpansions from "./MacroExpansions";
import type IDiscoveredFile from "../1-Discover/types/IDiscoveredFile";
import type TMacroExpansion from "../../types/TMacroExpansion";
import type IHeaderPreprocessor from "./preprocessor/types/IHeaderPreprocessor";
import type IFileIncludes from "../1-Discover/types/IFileIncludes";
import type IHeaderMacroDump from "./types/IHeaderMacroDump";
import type IPipelineFile from "../1-Discover/types/IPipelineFile";

class HeaderMacroDumps {
  /**
   * Every cnx file with a C include, to its dump, and (#1916) to its includes'
   * expanded slices from the same run; null when none could be preprocessed.
   * Devin, #2746: the dump holds the names the run expanded in each of
   * `headers`, its slice against the header's text as 1.1 read it.
   */
  static async read(
    files: readonly IPipelineFile[],
    includes: ReadonlyMap<string, IFileIncludes>,
    preprocessor: IHeaderPreprocessor | null,
    options: {
      readonly includeSearchPaths: readonly string[];
      readonly defines: Readonly<Record<string, string | boolean>>;
    },
    headers: {
      readonly files: readonly IDiscoveredFile[];
      readonly texts: ReadonlyMap<string, string>;
    },
  ): Promise<{
    readonly dumps: ReadonlyMap<string, IHeaderMacroDump>;
    readonly slices: ReadonlyMap<string, ReadonlyMap<string, string> | null>;
  }> {
    const withIncludes = files.flatMap((file) => {
      const own = includes.get(file.path);
      return own === undefined || own.cHeaderSpecs.length === 0
        ? []
        : [{ file, own }];
    });
    // Without a preprocessor a macro has no type, as before #1688
    if (!preprocessor?.isAvailable()) {
      return {
        dumps: new Map(
          withIncludes.map(({ file }) => [
            file.path,
            {
              dump: null,
              headerFiles: new Set<string>(),
              redefinedNames: new Set<string>(),
              complete: false,
              expandedNames: new Map(),
            },
          ]),
        ),
        slices: new Map(),
      };
    }
    const limit = ConcurrencyLimit.create(availableParallelism());
    const dumps = await Promise.all(
      withIncludes.map(async ({ file, own }) => {
        const read = await limit(() =>
          ExternalDeclarationOracle.macroDump(own.cHeaderSpecs, preprocessor, {
            // The file's own directory first, as C searches a quoted include
            includePaths: [
              own.quotedIncludeDirectory,
              ...options.includeSearchPaths,
            ],
            includeResolutions: own.resolutions,
            defines: { ...options.defines },
          }),
        );
        const dump: IHeaderMacroDump = {
          dump: read?.dump ?? null,
          headerFiles: read?.headerFiles ?? new Set<string>(),
          redefinedNames: read?.redefinedNames ?? new Set<string>(),
          complete: read?.complete === true,
          expandedNames: HeaderMacroDumps.expandedNames(
            read?.slices ?? null,
            headers,
          ),
        };
        return { path: file.path, dump, slices: read?.slices ?? null };
      }),
    );
    return {
      dumps: new Map(dumps.map((read) => [read.path, read.dump])),
      slices: new Map(dumps.map((read) => [read.path, read.slices])),
    };
  }

  /**
   * Devin, #2746: each of `headers` the run read, by path, to the names it
   * expanded in the header's own code, its slice against its text
   */
  private static expandedNames(
    slices: ReadonlyMap<string, string> | null,
    headers: {
      readonly files: readonly IDiscoveredFile[];
      readonly texts: ReadonlyMap<string, string>;
    },
  ): ReadonlyMap<string, ReadonlyMap<string, TMacroExpansion>> {
    const real = HeaderFileKeys.realPaths(headers.files);
    const read = HeaderFileKeys.resolvedKeys(slices, real);
    const expanded = new Map<string, ReadonlyMap<string, TMacroExpansion>>();
    for (const file of headers.files) {
      const slice = read.get(HeaderFileKeys.keyOf(file.path, real));
      const text = headers.texts.get(file.path);
      if (slice !== undefined && text !== undefined) {
        expanded.set(file.path, MacroExpansions.of(text, slice));
      }
    }
    return expanded;
  }
}

export default HeaderMacroDumps;
