import { dirname } from "node:path";

import ConfigLoader from "./ConfigLoader";
import IncludeDiscovery from "../cnx/PARSE/1-Discover/IncludeDiscovery";
import type IFileSystem from "../cnx/types/IFileSystem";
import type IProjectPlaces from "../cnx/types/IProjectPlaces";

/**
 * #2151: the output places a project's own config names, for a file of that
 * project that another project's run generates.
 */
class ProjectPlaces {
  /** The places of the project that holds `directory` */
  static of(directory: string, fs: IFileSystem): IProjectPlaces {
    const config = ConfigLoader.load(directory, fs);
    return {
      root: IncludeDiscovery.findProjectRoot(directory, fs) ?? undefined,
      outDir: ProjectPlaces.directoryOf(config.output),
      headerOutDir: config.headerOut,
    };
  }

  /** A config's `output` as a directory: a named `.c`/`.cpp` file's own */
  private static directoryOf(output: string | undefined): string | undefined {
    if (!output) return undefined;
    return /\.(c|cpp)$/.test(output) ? dirname(output) : output;
  }
}

export default ProjectPlaces;
