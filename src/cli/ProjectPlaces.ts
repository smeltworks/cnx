import { dirname } from "node:path";

import ConfigLoader from "./ConfigLoader";
import EffectiveConfig from "./EffectiveConfig";
import OutputPlace from "./OutputPlace";
import type IFileSystem from "../cnx/types/IFileSystem";
import type IProjectPlaces from "../cnx/types/IProjectPlaces";

/**
 * #2151: where another project's own run writes its files, for a run that
 * generates them.
 */
class ProjectPlaces {
  /**
   * The places a run of `entry` with no arguments has: its project's config,
   * read as that run reads it
   */
  static of(entry: string, fs: IFileSystem): IProjectPlaces {
    const config = EffectiveConfig.of(
      { inputFiles: [entry] },
      ConfigLoader.load(dirname(entry), fs),
    );
    const place = OutputPlace.of(config.outputPath, entry, fs);
    return {
      outDir: place.outDir,
      headerOutDir: config.headerOutDir,
      entryOutput: place.explicitOutputFile ?? undefined,
    };
  }

  /**
   * What a pipeline is handed to ask with. The command line's run and the
   * editor's take the same one, so both name another project's header where
   * that project writes it.
   */
  static reader(fs: IFileSystem): (entry: string) => IProjectPlaces {
    return (entry) => ProjectPlaces.of(entry, fs);
  }
}

export default ProjectPlaces;
