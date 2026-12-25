import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import DiagnosticManifest from "../diagnostics/DiagnosticManifest";
import ErrorCodeRegistry from "../diagnostics/ErrorCodeRegistry";
import TestUtils from "../test-utils";
import FileScanner from "../utils/FileScanner";
import SourceModule from "../utils/SourceModule";
import type ISampledProgram from "./ISampledProgram";

/**
 * The programs `repeated-runs.test.ts` transpiles. They are worked out from the
 * fixtures each time, so a new code or a new folder joins without an edit here:
 *
 * - fixtures that together assert every diagnostic code, and a syntax error,
 *   which has none;
 * - the largest fixture that transpiles of each folder directly under `tests/`;
 * - one whose run warns, named below.
 */
class CorpusSample {
  /**
   * Its includes form a cycle, and its run warns of that. A warning with no
   * code is asserted nowhere, so no search of the corpus finds one.
   */
  private static readonly WARNS =
    "tests/bugs/issue-1301-cyclic-include-enum-sources/cyclic-include.test.cnx";

  /**
   * Another file a fixture's diagnostic can be in: one it includes, or a config
   * of its own. 2.1 Analyze reads only the file a server is asked about, and the
   * server has its own config, so neither is sure to be reported to it.
   */
  private static readonly ANOTHER_FILE = /\.(?:cnx|config\.json)$/;

  /** Near enough to put the fixtures that cost most to transpile last */
  private static readonly READS_A_HEADER = /\.h(?:pp)?[>"]/;

  /**
   * The codes that a fixture asserts, and the folders with a fixture that
   * transpiles, that `programs` has nothing for. Read from the manifest, not
   * from what `programs()` read, so a mistake there is not repeated here.
   */
  static uncovered(programs: readonly ISampledProgram[]): string[] {
    const manifest = DiagnosticManifest.collect(SourceModule.rootDir);
    const asserted = manifest.flatMap(({ codes }) =>
      DiagnosticManifest.named(codes),
    );
    const rejected = new Set(manifest.map(({ fixture }) => fixture));
    const folders = CorpusSample.fixturePaths()
      .map((path) => SourceModule.relativePath(path))
      .filter((path) => !rejected.has(path))
      .map((path) => CorpusSample.folderOf(path));
    const covered = new Set(
      programs.flatMap(
        ({ path, codes }) => codes ?? [CorpusSample.folderOf(path)],
      ),
    );
    return [...new Set([...asserted, ...folders])]
      .filter((name) => !covered.has(name))
      .sort((a, b) => a.localeCompare(b));
  }

  /**
   * The rejected programs come first, and among them the ones the earliest pass
   * rejects. A program that stops early reads what runs before it left behind
   * and writes little of it anew, so it runs before every program that gets
   * further, and when the caller reverses the order, after all of them.
   */
  static programs(): ISampledProgram[] {
    const fixtures = CorpusSample.fixturePaths()
      .map((path) => CorpusSample.read(path))
      .sort((a, b) => CorpusSample.byCost(a, b));
    return [
      ...CorpusSample.byPass(CorpusSample.covering(fixtures)),
      ...CorpusSample.largestOfEachFolder(fixtures),
      ...fixtures.filter(({ path }) => path === CorpusSample.WARNS),
    ];
  }

  private static fixturePaths(): string[] {
    return FileScanner.findTestFiles(join(SourceModule.rootDir, "tests"));
  }

  /** The folder directly under `tests/` that holds a path, or `tests` itself */
  private static folderOf(path: string): string {
    return path.split("/").slice(0, -1).slice(0, 2).join("/");
  }

  private static read(full: string): ISampledProgram {
    const source = readFileSync(full, "utf-8");
    const asserted = TestUtils.expectedErrorPath(full);
    const codes = existsSync(asserted)
      ? CorpusSample.ownCodes(readFileSync(asserted, "utf-8"))
      : null;
    return {
      path: SourceModule.relativePath(full),
      source,
      config: {
        include: [join(SourceModule.rootDir, "tests", "include")],
        target: TestUtils.harnessTarget(source),
        // E0507 is reported only to a project that asks for C
        cppRequired: codes?.includes("E0507") ? false : undefined,
        // Nothing may be written into the repository
        noCache: true,
      },
      codes,
    };
  }

  private static ownCodes(snapshot: string): string[] {
    const own = TestUtils.readDiagnostics(snapshot).filter(
      ({ file }) => file === null || !CorpusSample.ANOTHER_FILE.test(file),
    );
    return [...new Set(own.flatMap(({ codes }) => codes))];
  }

  /** The path decides last, so every machine picks the same sample */
  private static byCost(a: ISampledProgram, b: ISampledProgram): number {
    const header = ({ source }: ISampledProgram): number =>
      Number(CorpusSample.READS_A_HEADER.test(source));
    return (
      header(a) - header(b) ||
      a.source.length - b.source.length ||
      a.path.localeCompare(b.path)
    );
  }

  /** The fixture that asserts most of the codes still missing, until none is */
  private static covering(
    fixtures: readonly ISampledProgram[],
  ): ISampledProgram[] {
    const missing = new Set(fixtures.flatMap(({ codes }) => codes ?? []));
    const adds = ({ codes }: ISampledProgram): number =>
      codes?.filter((code) => missing.has(code)).length ?? 0;
    const chosen: ISampledProgram[] = [];
    while (missing.size > 0) {
      const next = fixtures.reduce((best, fixture) =>
        adds(fixture) > adds(best) ? fixture : best,
      );
      next.codes?.forEach((code) => missing.delete(code));
      chosen.push(next);
    }
    return chosen;
  }

  /**
   * By the module the registry names for a code, which sorts as the passes run.
   * A syntax error and a MISRA rule have no row, and go before 2.1's.
   */
  private static byPass(
    programs: readonly ISampledProgram[],
  ): ISampledProgram[] {
    const registry = join(SourceModule.rootDir, "docs", "error-codes.md");
    const modules = new Map(
      ErrorCodeRegistry.rows(readFileSync(registry, "utf-8")).map(
        ({ code, source }) => [code, source],
      ),
    );
    const moduleOf = ({ codes }: ISampledProgram): string =>
      modules.get(codes?.[0] ?? "") ?? "`TRANSPILE";
    return [...programs].sort((a, b) => moduleOf(a).localeCompare(moduleOf(b)));
  }

  private static largestOfEachFolder(
    fixtures: readonly ISampledProgram[],
  ): ISampledProgram[] {
    const largest = new Map<string, ISampledProgram>();
    for (const fixture of fixtures) {
      if (fixture.codes !== null) continue;
      const folder = CorpusSample.folderOf(fixture.path);
      const best = largest.get(folder);
      if (best === undefined || fixture.source.length > best.source.length) {
        largest.set(folder, fixture);
      }
    }
    return [...largest.values()];
  }
}

export default CorpusSample;
