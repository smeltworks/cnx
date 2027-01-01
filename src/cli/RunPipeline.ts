import { resolve } from "node:path";

import OutputPlace from "./OutputPlace";
import ProjectPlaces from "./ProjectPlaces";
import Transpiler from "./Transpiler";
import type ICliConfig from "./types/ICliConfig";
import InputExpansion from "../cnx/PARSE/1-Discover/InputExpansion";
import NodeFileSystem from "../cnx/PARSE/1-Discover/NodeFileSystem";

/**
 * The pipeline of one command line: the one place its config becomes a run's.
 * A run (`Runner`) and a clean (`CleanCommand`) of one command line name the
 * same files because both start here (#2056).
 */
class RunPipeline {
  /**
   * The pipeline a run of `config` starts, or why the command line names no
   * run, as the text of an error
   */
  static of(config: ICliConfig): Transpiler | string {
    const resolvedInput = resolve(config.input);
    const { outDir, explicitOutputFile } = OutputPlace.of(
      config.outputPath,
      resolvedInput,
      NodeFileSystem.instance,
    );

    // #2901: the name is the entry's output, and a C or C++ entry has none
    if (
      explicitOutputFile !== null &&
      InputExpansion.isCppEntryPoint(resolvedInput)
    ) {
      return `'${config.outputPath}' names the file the entry's output is written as, and '${config.input}' is not a cnx file, so it has no output. Name a directory.`;
    }

    return new Transpiler(
      {
        input: resolvedInput,
        includeDirs: config.includeDirs,
        outDir,
        outDirNamedByUser: config.outputNamedByUser,
        headerOutDir: config.headerOutDir,
        headerOutDirNamedByUser: config.headerOutNamedByUser,
        entryOutput: explicitOutputFile ?? undefined,
        projectPlaces: (entry) =>
          ProjectPlaces.of(entry, NodeFileSystem.instance),
        defines: config.defines,
        cppRequired: config.cppRequired,
        noCache: config.noCache,
        parseOnly: config.parseOnly,
        target: config.target,
        compileCommands: config.compileCommands,
        pioEnv: config.pioEnv,
        debugMode: config.debugMode,
      },
      NodeFileSystem.instance,
    );
  }
}

export default RunPipeline;
