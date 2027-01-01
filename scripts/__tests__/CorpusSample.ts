import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import DiagnosticManifest from "../diagnostics/DiagnosticManifest";
import ProgramTarget from "../ProgramTarget";
import ExpectedDiagnostics from "../diagnostics/ExpectedDiagnostics";
import TestList from "../runner/TestList";
import TestPlace from "../runner/TestPlace";
import TestMarkers from "../TestMarkers";
import FileScanner from "../utils/FileScanner";
import SourceModule from "../utils/SourceModule";
import type ISampledProgram from "./ISampledProgram";

type TNames = (program: ISampledProgram) => readonly string[];

/**
 * The programs `repeated-runs.test.ts` transpiles. They are worked out from the
 * fixtures each time, so a new code, folder or form joins without an edit here:
 *
 * - fixtures that together assert every diagnostic code, and a syntax error,
 *   which has none;
 * - the largest fixture that transpiles of each folder directly under `tests/`;
 * - fixtures with the forms (`FORMS` below) that the code of those does not have;
 * - two that no search of the corpus finds, named below.
 */
class CorpusSample {
  /**
   * Its compile database gives no command, and its run stops there, before it
   * settles whether it is C or C++.
   */
  private static readonly SETTLES_NO_MODE =
    "tests/include/compile-database-no-command/no-command-error.test.cnx";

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

  /**
   * What generated code is told apart by, in the order below:
   *
   * - the name of a helper function;
   * - the first word of any other reserved name, as a program's own name can
   *   follow it;
   * - the signature of `main`;
   * - the name of a `<stdint.h>` type;
   * - the citation a note opens with, which others can share, and the lower-case
   *   words after it, as a program's own name can follow them.
   *
   * A run that leaves one out because an earlier run wrote it shows that only in
   * a program that has it.
   */
  private static readonly FORMS = [
    /\bcnx_\w+(?=\()/g,
    /\bcnx_[a-z]+/g,
    /\bint main\([^)]*\)/g,
    /\bu?int\w*_t\b/g,
    /\/[*/] (?:ADR-|MISRA |C11 )[^\n]*?: [a-z' ,-]*/g,
  ];

  /** Near enough to put the fixtures that cost most to transpile last */
  private static readonly READS_A_HEADER = /\.h(?:pp)?[>"]/;

  /**
   * The rejected programs run before the ones that transpile, and so after them
   * when the order is reversed. A program that stops early writes nothing where
   * the later passes would, so it can show what a longer run left there. The
   * first one stops before it settles a mode, and shows a mode that was kept.
   */
  static programs(): ISampledProgram[] {
    const fixtures = CorpusSample.fixtures();
    const named = (name: string): ISampledProgram[] =>
      fixtures.filter(({ path }) => path === name);
    const codes: TNames = (program) => program.codes ?? [];
    const forms: TNames = (program) => program.forms;
    const first = named(CorpusSample.SETTLES_NO_MODE);
    const largest = CorpusSample.largestOfEachFolder(fixtures);
    return [
      ...first,
      ...CorpusSample.covering(fixtures, codes, first),
      ...largest,
      ...CorpusSample.covering(fixtures, forms, largest),
      ...named(CorpusSample.WARNS),
    ];
  }

  /**
   * The codes, forms and folders directly under `tests/` that the corpus has and
   * `programs` has not. The codes are read from the manifest and the folders from
   * the snapshots of generated code, not as `programs()` reads them, so a mistake
   * there is not repeated here.
   */
  static uncovered(programs: readonly ISampledProgram[]): string[] {
    const codes = DiagnosticManifest.collect(SourceModule.rootDir).flatMap(
      (entry) => DiagnosticManifest.named(entry.codes),
    );
    const folder = (path: string): string =>
      /^tests\/(?:[^/]+\/)?/.exec(path)?.[0] ?? path;
    const folders = readdirSync(TestPlace.REPOSITORY.folder, {
      recursive: true,
      encoding: "utf-8",
    })
      .filter((path) => /\.expected\.c(?:pp)?$/.test(path))
      .map((path) => folder(`tests/${path}`));
    const forms = CorpusSample.fixtures().flatMap((fixture) => fixture.forms);
    const covered = new Set(
      programs.flatMap((program) => [
        ...(program.codes ?? [folder(program.path)]),
        ...program.forms,
      ]),
    );
    return [...new Set([...codes, ...folders, ...forms])].filter(
      (name) => !covered.has(name),
    );
  }

  /**
   * The code and the header that the test runner compares a fixture's with in
   * a mode, each empty when there is none
   */
  static expectedOutput(path: string, mode: "c" | "cpp"): [string, string] {
    const full = join(SourceModule.rootDir, path);
    const read = (kind: string): string => {
      const snapshot = TestList.expected(full, kind);
      return existsSync(snapshot) ? readFileSync(snapshot, "utf-8") : "";
    };
    return mode === "cpp" ? [read("cpp"), read("hpp")] : [read("c"), read("h")];
  }

  /** Every fixture, in the order in which the sample prefers them */
  private static fixtures(): ISampledProgram[] {
    return FileScanner.findTestFiles(TestPlace.REPOSITORY.folder)
      .map((path) => CorpusSample.read(path))
      .sort((a, b) => CorpusSample.byCost(a, b));
  }

  private static read(full: string): ISampledProgram {
    const path = SourceModule.relativePath(full);
    const source = readFileSync(full, "utf-8");
    const { codes, asserted } = CorpusSample.codesIn(
      TestList.expected(full, "error"),
    );
    return {
      path,
      source,
      config: {
        include: [TestPlace.REPOSITORY.sharedInclude],
        target: ProgramTarget.givenTo(source),
        cppRequired: CorpusSample.languageAsked(source, codes),
        // Nothing may be written into the repository
        noCache: true,
      },
      codes,
      asserted,
      forms: codes === null ? CorpusSample.formsOf(path, source) : [],
    };
  }

  /**
   * The language a fixture's project asks for, where the fixture needs one:
   * C for E0507, which is reported only to a project that asks for C, and
   * C++ for a fixture only C++ takes (`test-cpp-only`), as its runner asks.
   * A header with no C++ syntax settles C, and overloads in one are C++'s.
   * Undefined for the rest, whose mode the run settles
   */
  private static languageAsked(
    source: string,
    codes: readonly string[] | null,
  ): boolean | undefined {
    if (codes?.includes("E0507")) return false;
    return TestMarkers.modesOf(source).includes("c") ? undefined : true;
  }

  private static codesIn(
    snapshot: string,
  ): Pick<ISampledProgram, "codes" | "asserted"> {
    if (!existsSync(snapshot)) return { codes: null, asserted: [] };
    const all = ExpectedDiagnostics.read(readFileSync(snapshot, "utf-8"));
    const own = all.filter(
      ({ file }) => file === null || !CorpusSample.ANOTHER_FILE.test(file),
    );
    const [codes, asserted] = [own, all].map((diagnostics) => [
      ...new Set(diagnostics.flatMap((diagnostic) => diagnostic.codes)),
    ]);
    return { codes, asserted };
  }

  /** From C where a fixture has both, as a server settles most of them */
  private static formsOf(path: string, source: string): string[] {
    const [mode] = TestMarkers.modesOf(source);
    const output = CorpusSample.expectedOutput(path, mode).join("\n");
    const forms = CorpusSample.FORMS.flatMap(
      (form) => output.match(form) ?? [],
    );
    // A program's own comments are in its output as well
    return [...new Set(forms)].filter((form) => !source.includes(form));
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

  /** The fixture with most of the names `chosen` lacks, until it lacks none */
  private static covering(
    fixtures: readonly ISampledProgram[],
    names: TNames,
    chosen: readonly ISampledProgram[],
  ): ISampledProgram[] {
    const missing = new Set(fixtures.flatMap(names));
    const adds = (program: ISampledProgram): number =>
      names(program).filter((name) => missing.has(name)).length;
    const added: ISampledProgram[] = [];
    chosen.flatMap(names).forEach((name) => missing.delete(name));
    while (missing.size > 0) {
      const next = fixtures.reduce((best, fixture) =>
        adds(fixture) > adds(best) ? fixture : best,
      );
      names(next).forEach((name) => missing.delete(name));
      added.push(next);
    }
    return added;
  }

  private static largestOfEachFolder(
    fixtures: readonly ISampledProgram[],
  ): ISampledProgram[] {
    const largest = new Map<string, ISampledProgram>();
    for (const fixture of fixtures) {
      if (fixture.codes !== null) continue;
      const folder = fixture.path.split("/").slice(1, -1)[0] ?? "";
      const best = largest.get(folder);
      if (best === undefined || fixture.source.length > best.source.length) {
        largest.set(folder, fixture);
      }
    }
    return [...largest.values()];
  }
}

export default CorpusSample;
