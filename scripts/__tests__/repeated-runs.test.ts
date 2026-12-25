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

import { beforeAll, describe, expect, it } from "vitest";

import ServeCommand from "../../src/cli/serve/ServeCommand";
import type IFileConfig from "../../src/cli/types/IFileConfig";
import type ITranspilerResult from "../../src/cli/types/ITranspilerResult";
import type IFileResult from "../../src/cnx/types/IFileResult";
import DiagnosticManifest from "../diagnostics/DiagnosticManifest";
import CorpusSample from "./CorpusSample";
import type ISampledProgram from "./ISampledProgram";
import RepeatedRuns from "./RepeatedRuns";

/**
 * vitest's budget is for one transpile, and this is about 490. They took 93 to
 * 116 s on a laptop with twice as much to do as it has cores, so this leaves
 * room for a machine five times slower, and for coverage.
 */
const LIMIT_MS = 900_000;

const codesReported = ({ errors, warnings }: ITranspilerResult): string[] =>
  [...errors.map(({ message }) => message), ...warnings].flatMap((text) =>
    DiagnosticManifest.named(DiagnosticManifest.parseCodes(text)),
  );

describe("the comparison of two rounds", () => {
  /** `Record` asks for every field, so one that a file gains joins the cases */
  const FILE: Record<keyof IFileResult, unknown> = {
    sourcePath: "",
    code: "",
    headerCode: "",
    outputPath: "",
    success: true,
    errors: [],
    declarationCount: 0,
    requirements: [],
  };
  const RESULT: Record<keyof ITranspilerResult, unknown> = {
    success: true,
    files: [FILE],
    filesProcessed: 1,
    symbolsCollected: 0,
    errors: [],
    warnings: [],
    target: undefined,
    outputFiles: [],
    grammarCoverage: undefined,
    requirements: [],
    adrSites: [],
    includes: new Map(),
    includesForeignHeader: new Set(),
  };

  const program = (name: string, config: IFileConfig): ISampledProgram => ({
    path: name,
    source: name,
    config,
    codes: null,
  });
  const PROGRAMS = [
    program("a", {}),
    program("b", {}),
    program("c", { target: "host" }),
  ];

  /** Runs them on a server whose answer to its nth run `answer` makes from n */
  const changedOn = async (
    answer: (run: number) => object,
    mode?: (run: number) => boolean | undefined,
  ): Promise<string[]> => {
    let run = 0;
    const server = {
      transpile: async (): Promise<ITranspilerResult> => {
        run += 1;
        return { ...RESULT, ...answer(run) } as ITranspilerResult;
      },
      isCppMode: () => mode?.(run),
    };
    return (await RepeatedRuns.of(PROGRAMS, () => server)).changed;
  };

  it("runs every program, then every one again in reverse, on one server for each config", async () => {
    const asked: string[] = [];
    let servers = 0;
    const { first, changed } = await RepeatedRuns.of(PROGRAMS, () => {
      servers += 1;
      const server = servers;
      return {
        transpile: async (input) => {
          if (input.kind === "source") asked.push(`${input.source}${server}`);
          return RESULT as ITranspilerResult;
        },
        isCppMode: () => undefined,
      };
    });
    expect(asked).toEqual(["a1", "b1", "c2", "c2", "b1", "a1"]);
    expect(first.map((answer) => answer.program)).toEqual(PROGRAMS);
    expect(changed).toEqual([]);
  });

  it.each(Object.keys(RESULT))("sees a change in %s", async (field) => {
    expect(await changedOn((run) => ({ [field]: run }))).toHaveLength(3);
  });

  it.each(Object.keys(FILE))("sees a change in a file's %s", async (field) => {
    const changed = await changedOn((run) => ({
      files: [{ ...FILE, [field]: run }],
    }));
    expect(changed).toHaveLength(3);
  });

  it("sees a change in what a run prints", async () => {
    const changed = await changedOn((run) => {
      console.warn(run);
      return {};
    });
    expect(changed).toHaveLength(3);
  });

  it("sees a list that each run adds to", async () => {
    const warnings: string[] = [];
    const changed = await changedOn(() => {
      warnings.push("again");
      return { warnings };
    });
    expect(changed).toHaveLength(3);
  });

  it("names the program, what it answered and what that became", async () => {
    const changed = await changedOn(
      () => ({}),
      (run) => (run > 3 ? false : undefined),
    );
    expect(changed[0]).toBe('a: "mode": "(undefined)", became "mode": false,');
    expect(changed).toHaveLength(3);
  });
});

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
  let runs: Awaited<ReturnType<typeof RepeatedRuns.of>>;

  beforeAll(async () => {
    runs = await RepeatedRuns.of(programs, ServeCommand.transpilerFor);
  }, LIMIT_MS);

  it("answers what it answered the first time", () => {
    expect(runs.changed).toEqual([]);
  });

  it("has the diagnostics or the output each program was picked for", () => {
    const missing = runs.first.flatMap(({ program, result }) => {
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
    const uncodedWarnings = runs.first
      .flatMap(({ result }) => result.warnings)
      .filter((warning) => DiagnosticManifest.parseCodes(warning).length === 0);
    expect(runs.first.some(({ result }) => result.success)).toBe(true);
    expect(runs.first.some(({ result }) => !result.success)).toBe(true);
    expect(uncodedWarnings).not.toEqual([]);
    // The first run settles neither C nor C++. In the second round it follows
    // one that did, so a mode kept from there (#1428) would be a difference.
    expect(runs.first[0].mode).toBeUndefined();
    expect(runs.first[1].mode).toBeDefined();
  });
});
