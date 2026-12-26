import { existsSync, readFileSync } from "node:fs";
import { dirname } from "node:path";

import TargetCatalogFile from "../../src/cli/TargetCatalogFile";
import NodeFileSystem from "../../src/cnx/PARSE/1-Discover/NodeFileSystem";
import type ITargetDescription from "../../src/cnx/types/ITargetDescription";
import ProgramTarget from "../ProgramTarget";
import TestMarkers from "../TestMarkers";
import TestUtils from "../test-utils";
import type ICheckReport from "../types/ICheckReport";
import type IGeneratedFile from "../types/IGeneratedFile";
import type ITargetCompiler from "../types/ITargetCompiler";
import SourceText from "../utils/SourceText";
import CheckReport from "./CheckReport";

/** What a program's own source says about the files generated from it. */
interface IProgramFacts {
  /** The compiler of its target, or why it has none. */
  readonly compiler: ITargetCompiler | string;
  /** The project's own include folders, from its config and compile database. */
  readonly includeDirs: readonly string[];
  /** It cannot be compiled without destroying what the fixture tests. */
  readonly uncompilable: boolean;
}

/**
 * What the analysis of each generated file depends on, decided once for every
 * tool.
 */
class GeneratedFiles {
  /**
   * Describe the files that have code and whose target has a compiler, and
   * report the others: no tool can say anything of a file without code, or be
   * told what the file is for without a compiler.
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
      if (!GeneratedFiles.hasCode(path)) {
        const message = "there is no code in it";
        reports.push(
          CheckReport.failed([{ tool: "content", file: path, message }]),
        );
        continue;
      }
      // A program's `.c` and `.cpp` have the same target
      const entry = path.replace(/\.(?:c|cpp)$/, ".cnx");
      const program =
        programs.get(entry) ?? GeneratedFiles.programAt(entry, catalog);
      programs.set(entry, program);
      const { compiler, includeDirs, uncompilable } = program;
      if (typeof compiler === "string") {
        const problem = { tool: "target", file: path, message: compiler };
        reports.push(CheckReport.unanalyzed(problem, uncompilable));
      } else {
        const language = path.endsWith(".cpp") ? "cpp" : "c";
        files.push({ path, language, compiler, includeDirs, uncompilable });
      }
    }
    return { files, report: CheckReport.join(reports) };
  }

  /**
   * Whether there is any code in a file. The tools have nothing to say about
   * one without, and an empty file has to fail and not pass (#1811). Code that
   * the preprocessor drops counts, so a file all in `#if 0` is not noticed here.
   * The MISRA analysis fails such a file, if it is C.
   */
  private static hasCode(path: string): boolean {
    const text = readFileSync(path, "utf-8");
    return /\w/.test(SourceText.withoutComments(text));
  }

  private static programAt(
    entry: string,
    catalog: ReadonlyMap<string, ITargetDescription>,
  ): IProgramFacts {
    const source = existsSync(entry) ? readFileSync(entry, "utf-8") : "";
    const transpileOnly = TestUtils.hasTranspileOnlyMarker(source);
    return {
      compiler: ProgramTarget.compilerOf(
        entry,
        TestUtils.harnessTarget(source),
        catalog,
      ),
      includeDirs: ProgramTarget.projectIncludeDirs(dirname(entry)),
      uncompilable:
        transpileOnly && TestMarkers.has("test-uncompilable", source),
    };
  }
}

export default GeneratedFiles;
