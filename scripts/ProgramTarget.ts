/**
 * The target the transpiler settles for a program (ADR-049), without a
 * transpile.
 *
 * The decision is the transpiler's own: 1.1 Discover finds the program's files,
 * and `RunTarget.resolve` settles the target from them, as in a run. The run is
 * the test runner's: it gets a target option and the shared include folder,
 * over the config file of the project the program is in, in the environment that
 * the test runner launches cnx with.
 */
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";

import ConfigLoader from "../src/cli/ConfigLoader";
import EffectiveConfig from "../src/cli/EffectiveConfig";
import Discover from "../src/cnx/PARSE/1-Discover/Discover";
import NodeFileSystem from "../src/cnx/PARSE/1-Discover/NodeFileSystem";
import RunAnchor from "../src/cnx/PARSE/1-Discover/RunAnchor";
import CnxSourceParser from "../src/cnx/PARSE/2-Parse/CnxSourceParser";
import RunTarget from "../src/cnx/PARSE/2-Parse/RunTarget";
import type IRunTargetInputs from "../src/cnx/PARSE/2-Parse/types/IRunTargetInputs";
import type ITargetDescription from "../src/cnx/types/ITargetDescription";
import type ITranspileError from "../src/cnx/types/ITranspileError";
import type TResolvedTarget from "../src/cnx/types/TResolvedTarget";
import BuildMachine from "../src/cnx/utils/BuildMachine";
import TargetMatrix from "./TargetMatrix";
import TestMarkers from "./TestMarkers";
import type ITargetCompiler from "./types/ITargetCompiler";
import SourceModule from "./utils/SourceModule";
import TranspilerEnvironment from "./utils/TranspilerEnvironment";

const INCLUDE_DIR = join(SourceModule.rootDir, "tests/include");

/** Everything in a program and its project that can name its target. */
type TTargetNames = Pick<IRunTargetInputs, "option" | "platformio" | "files">;

class ProgramTarget {
  /**
   * The target of the program that starts at `entry`, or why it has none.
   *
   * @param option - the target its run is given, which any `#pragma` outranks
   * @param catalog - `TargetCatalogFile.targets`. That reads the catalog on
   *   every call, so a caller with many programs calls it once.
   */
  static of(
    entry: string,
    option: string | undefined,
    catalog: ReadonlyMap<string, ITargetDescription>,
  ): TResolvedTarget | string {
    if (!existsSync(entry)) return `there is no ${entry}`;
    const source = readFileSync(entry, "utf-8");
    // An entry that includes no `.cnx` file is the whole program. Nothing but
    // its own pragmas can then outrank a given option, so there is no project
    // to read. The word in a comment only costs a discovery.
    const names =
      option !== undefined && !source.includes(".cnx")
        ? { option, files: [ProgramTarget.pragmasOf(entry, source)] }
        : TranspilerEnvironment.within(() =>
            ProgramTarget.discover(entry, option),
          );
    if (typeof names === "string") return names;
    const target = RunTarget.resolve({
      ...names,
      catalog,
      buildMachinePlatform: BuildMachine.platform(),
    });
    return target.kind === "resolved"
      ? target
      : ProgramTarget.messages(target.errors);
  }

  /**
   * The target option that every run of a test gets (#1668).
   *
   * ADR-049: every program names a target. A test that names none runs for the
   * build machine; `// test-no-target` opts out, for tests about where the
   * target comes from. A `#pragma` still decides, since source outranks the
   * option. One function, so that the scripts which run a test cannot disagree.
   */
  static givenTo(source: string): string | undefined {
    return TestMarkers.has("test-no-target", source)
      ? undefined
      : TargetMatrix.HOST;
  }

  /**
   * The include folders the program in `directory` gets from its project: its
   * config file's `include` and its compile database's `-I`, resolved by the
   * same discovery a run uses. Tests compile and analyze a fixture's generated
   * code with these, as the transpiler did.
   */
  static projectIncludeDirs(directory: string): readonly string[] {
    return ProgramTarget.includeDirs(directory, []);
  }

  /**
   * The include folders that a run of the test runner has for the program in
   * `directory`, in their order: its project's and the shared one.
   */
  static runIncludeDirs(directory: string): readonly string[] {
    return ProgramTarget.includeDirs(directory, [INCLUDE_DIR]);
  }

  /** @param given - the folders that a launch names in `--include` */
  private static includeDirs(
    directory: string,
    given: string[],
  ): readonly string[] {
    return TranspilerEnvironment.within(() => {
      const config = EffectiveConfig.of(
        { inputFiles: [], includeDirs: given },
        ConfigLoader.load(directory),
      );
      const settings = { ...config, outDir: directory, debugMode: false };
      return RunAnchor.at(directory, null, settings, NodeFileSystem.instance)
        .includeDirs;
    });
  }

  /** The compiler of that target, or why it has none. */
  static compilerOf(
    entry: string,
    option: string | undefined,
    catalog: ReadonlyMap<string, ITargetDescription>,
  ): ITargetCompiler | string {
    const target = ProgramTarget.of(entry, option, catalog);
    return typeof target === "string"
      ? target
      : TargetMatrix.compilerFor(target, catalog);
  }

  /** Read what a run of the program would, or say why the run would stop. */
  private static discover(
    entry: string,
    option: string | undefined,
  ): TTargetNames | string {
    const directory = dirname(entry);
    const config = EffectiveConfig.of(
      { inputFiles: [entry], includeDirs: [INCLUDE_DIR], target: option },
      ConfigLoader.load(directory),
    );
    const settings = { ...config, outDir: directory, debugMode: false };
    const { graph, errors } = Discover.run(
      { kind: "files" },
      RunAnchor.at(entry, null, settings, NodeFileSystem.instance),
      settings,
      NodeFileSystem.instance,
      [],
    );
    if (errors.length > 0) return ProgramTarget.messages(errors);
    return {
      option: graph.run.target.option,
      platformio: graph.anchor.platformio,
      files: graph.cnxFiles.map((file) =>
        ProgramTarget.pragmasOf(file.path, file.source),
      ),
    };
  }

  /** One file's pragmas. Most files have none, and a parse is slow. */
  private static pragmasOf(
    sourcePath: string,
    source: string,
  ): IRunTargetInputs["files"][number] {
    return {
      sourcePath,
      directives: source.includes("pragma")
        ? CnxSourceParser.parse(source).targetDirectives
        : [],
    };
  }

  private static messages(errors: readonly ITranspileError[]): string {
    return errors.map((error) => error.message).join("\n");
  }
}

export default ProgramTarget;
