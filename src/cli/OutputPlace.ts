import { dirname, resolve } from "node:path";

import type IFileSystem from "../cnx/types/IFileSystem";

interface IOutputPlace {
  /** The directory source files are written to */
  outDir: string;
  /** The file the entry's source is named, when `output` names one */
  explicitOutputFile: string | null;
}

/**
 * Where a run of one entry writes its source files, from the `output` its
 * config or its command line names. One derivation, for the run's own project
 * (`Runner`) and for another project whose files the run generates
 * (`ProjectPlaces`, #2151).
 */
class OutputPlace {
  static of(outputPath: string, entry: string, fs: IFileSystem): IOutputPlace {
    if (!outputPath) {
      return { outDir: dirname(entry), explicitOutputFile: null };
    }

    const isExplicitFile =
      /\.(c|cpp)$/.test(outputPath) && !outputPath.endsWith("/");

    // Directory path
    if (fs.isDirectory(outputPath) || outputPath.endsWith("/")) {
      return { outDir: outputPath, explicitOutputFile: null };
    }

    // Explicit output file
    if (isExplicitFile) {
      return {
        outDir: dirname(outputPath),
        explicitOutputFile: resolve(outputPath),
      };
    }

    // Default: treat as directory
    return { outDir: outputPath, explicitOutputFile: null };
  }
}

export default OutputPlace;
