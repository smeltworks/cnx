/**
 * An editor's server runs every request on one Transpiler, usually the same
 * file again. What a run leaves behind must not change a later one, and #1428,
 * #1430, #1432, #1452, #1662 and #1721 each did. `CrossRun*.test.ts` and
 * `OverlappingRuns.test.ts` each hold one shape that was met. This looks for
 * the ones that were not: it runs a sample of the fixtures twice in one process,
 * on the Transpiler the server makes, and compares everything a caller can read.
 *
 * The second round is the first one reversed. What the run just before left is
 * invisible when the same program comes before it both times.
 */

import { join } from "node:path";
import { beforeAll, describe, expect, it, vi } from "vitest";

import ServeCommand from "../../src/cli/serve/ServeCommand";
import type Transpiler from "../../src/cli/Transpiler";
import type IFileConfig from "../../src/cli/types/IFileConfig";
import type ITranspilerResult from "../../src/cli/types/ITranspilerResult";
import DiagnosticManifest from "../diagnostics/DiagnosticManifest";
import TestUtils from "../test-utils";
import SourceModule from "../utils/SourceModule";
import CorpusSample from "./CorpusSample";
import type ISampledProgram from "./ISampledProgram";

/**
 * vitest's budget is for one transpile, and this is about 490. They took 93 to
 * 116 s on a laptop with twice as much to do as it has cores, so this leaves
 * room for a machine five times slower, and for coverage.
 */
const LIMIT_MS = 900_000;

interface IAnswer {
  readonly program: ISampledProgram;
  readonly result: ITranspilerResult;
  readonly mode: boolean | undefined;
  /** `result` and `mode`, written down before the next run starts */
  readonly text: string;
}

/** Each value and each line of code on a line of its own, to show a difference */
const textOf = (value: unknown): string =>
  JSON.stringify(
    value,
    (_key, held: unknown) => {
      if (held instanceof Map || held instanceof Set) return [...held];
      return typeof held === "string" && held.includes("\n")
        ? held.split("\n")
        : held;
    },
    2,
  );

const transpilers = new Map<string, Transpiler>();

/** One for the whole sample, but for the few programs that need another config */
const transpilerFor = (program: ISampledProgram): Transpiler => {
  const config: IFileConfig = {
    include: [join(SourceModule.rootDir, "tests", "include")],
    target: TestUtils.harnessTarget(program.source),
    // E0507 is reported only to a project that asks for C
    cppRequired: program.codes?.includes("E0507") ? false : undefined,
    // Nothing may be written into the repository
    noCache: true,
  };
  const key = JSON.stringify(config);
  const transpiler = transpilers.get(key) ?? ServeCommand.transpilerFor(config);
  transpilers.set(key, transpiler);
  return transpiler;
};

const run = async (program: ISampledProgram): Promise<IAnswer> => {
  const transpiler = transpilerFor(program);
  const result = await transpiler.transpile({
    kind: "source",
    source: program.source,
    sourcePath: join(SourceModule.rootDir, program.path),
  });
  const mode = transpiler.isCppMode();
  return { program, result, mode, text: textOf({ ...result, mode }) };
};

const runEach = async (
  programs: readonly ISampledProgram[],
): Promise<IAnswer[]> => {
  const answers: IAnswer[] = [];
  for (const program of programs) {
    answers.push(await run(program));
  }
  return answers;
};

const codesReported = ({ errors, warnings }: ITranspilerResult): string[] =>
  [...errors.map(({ message }) => message), ...warnings].flatMap((text) =>
    DiagnosticManifest.named(DiagnosticManifest.parseCodes(text)),
  );

const programs = CorpusSample.programs();

describe("the sample", () => {
  it("covers every code a fixture asserts, and every folder with output", () => {
    expect(CorpusSample.uncovered(programs)).toEqual([]);
  });

  it("is refused when it is empty, or has nothing for a code or a folder", () => {
    const partial = programs.filter(
      ({ path, codes }) =>
        !codes?.includes("E0424") && !path.startsWith("tests/basics/"),
    );
    const missing = expect.arrayContaining(["E0424", "tests/basics"]);
    expect(CorpusSample.uncovered(partial)).toEqual(missing);
    expect(CorpusSample.uncovered([])).toEqual(missing);
  });
});

describe("a program transpiled again on the server's transpiler", () => {
  let first: IAnswer[] = [];
  let second: IAnswer[] = [];

  beforeAll(async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    first = await runEach(programs);
    second = await runEach([...programs].reverse());
    second.reverse();
    vi.restoreAllMocks();
  }, LIMIT_MS);

  it("answers what it answered the first time", () => {
    const changed = first.flatMap(({ program, text }, index) => {
      const difference = TestUtils.firstDifference(text, second[index].text);
      return difference === null
        ? []
        : [
            `${program.path}: ${difference.expected.trim()} became ${difference.actual.trim()}`,
          ];
    });
    expect(changed).toEqual([]);
  });

  it("has the diagnostics or the output each program was picked for", () => {
    const missing = first.flatMap(({ program, result }) => {
      if (program.codes === null) {
        return result.success ? [] : [`${program.path}: no output`];
      }
      const reported = codesReported(result);
      return program.codes
        .filter((code) => !reported.includes(code))
        .map((code) => `${program.path}: no ${code}`);
    });
    expect(missing).toEqual([]);
  });

  it("has a run of each kind that can leave something behind", () => {
    const uncodedWarnings = first
      .flatMap(({ result }) => result.warnings)
      .filter((warning) => DiagnosticManifest.parseCodes(warning).length === 0);
    expect(first.some(({ result }) => result.success)).toBe(true);
    expect(first.some(({ result }) => !result.success)).toBe(true);
    expect(uncodedWarnings).not.toEqual([]);
    // The first run settles neither C nor C++. In the second round it follows
    // one that did, so a mode kept from there (#1428) would be a difference. No
    // other test asks a Transpiler for its mode
    expect(first[0].mode).toBeUndefined();
    expect(first[1].mode).toBeDefined();
  });
});
