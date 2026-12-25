import { existsSync, readFileSync } from "node:fs";

import TargetCatalogFile from "../../src/cli/TargetCatalogFile";
import NodeFileSystem from "../../src/cnx/PARSE/1-Discover/NodeFileSystem";
import type ITargetDescription from "../../src/cnx/types/ITargetDescription";
import ProgramTarget from "../ProgramTarget";
import TestUtils from "../test-utils";
import type ICheckReport from "../types/ICheckReport";
import type IGeneratedFile from "../types/IGeneratedFile";
import type ITargetCompiler from "../types/ITargetCompiler";
import CheckReport from "./CheckReport";
import CppDetection from "./CppDetection";

/** What a program's own source says about the files generated from it. */
interface IProgramFacts {
  /** The compiler of its target, or why it has none. */
  readonly compiler: ITargetCompiler | string;
  readonly transpileOnly: boolean;
}

/**
 * What the analysis of each generated file depends on, decided once for every
 * tool.
 */
class GeneratedFiles {
  /**
   * Describe the files whose target has a compiler, and report the others: no
   * tool can be told what such a file is for.
   *
   * @param paths - the `.c` and `.cpp` files the test runner generated, each
   *   beside the `.cnx` it comes from
   */
  static read(paths: readonly string[]): {
    readonly files: readonly IGeneratedFile[];
    readonly report: ICheckReport;
  } {
    const catalog = TargetCatalogFile.targets(NodeFileSystem.instance);
    const programs = new Map<string, IProgramFacts>();
    const files: IGeneratedFile[] = [];
    const reports: ICheckReport[] = [];
    for (const path of paths) {
      // A program's `.c` and `.cpp` have the same target
      const entry = path.replace(/\.(?:c|cpp)$/, ".cnx");
      const program =
        programs.get(entry) ?? GeneratedFiles.programAt(entry, catalog);
      programs.set(entry, program);
      const { compiler, transpileOnly } = program;
      if (typeof compiler === "string") {
        const problem = { tool: "target", file: path, message: compiler };
        reports.push(CheckReport.unanalyzed(problem, transpileOnly));
      } else {
        const language = GeneratedFiles.languageOf(path);
        files.push({ path, language, compiler, transpileOnly });
      }
    }
    return { files, report: CheckReport.join(reports) };
  }

  private static programAt(
    entry: string,
    catalog: ReadonlyMap<string, ITargetDescription>,
  ): IProgramFacts {
    const source = existsSync(entry) ? readFileSync(entry, "utf-8") : "";
    return {
      compiler: ProgramTarget.compilerOf(
        entry,
        TestUtils.harnessTarget(source),
        catalog,
      ),
      transpileOnly: TestUtils.hasTranspileOnlyMarker(source),
    };
  }

  private static languageOf(path: string): IGeneratedFile["language"] {
    return path.endsWith(".cpp") || CppDetection.requiresCpp(path)
      ? "cpp"
      : "c";
  }
}

export default GeneratedFiles;
