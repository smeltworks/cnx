/**
 * An editor's server runs every request on one Transpiler, usually the same
 * file again, and what a run leaves behind must not change a later one. In
 * #1430, #1432 and #1662 it did, and a `CrossRun*.test.ts` holds each of those.
 * This looks for the ones no one has met: it transpiles a sample of the fixtures
 * twice in one process, on the Transpiler the server makes, and compares
 * everything a caller can read.
 *
 * ## What it does not see
 *
 * - What is wrong in the same way both times. The code and the header of the
 *   first round are compared with the fixture's snapshots, their includes
 *   aside (`linesOf`), and the codes of a
 *   rejected program with the ones its fixture asserts. The rest is compared only
 *   with itself: the text and the place of a diagnostic, and the warnings of a
 *   program that transpiles, which no fixture asserts.
 * - What is kept by path. Each path has one text here, and `PassChain.test.ts`
 *   is where one changes.
 * - What is kept by a name, unless two sampled programs use it differently.
 * - What only a program outside the sample would show. It has every code, every
 *   helper function, every `<stdint.h>` type, every signature of `main` and every
 *   note with a citation, but two notes that open with the same words count as
 *   one, and the rest of the generated code has nothing to look for it by.
 * - Most of what only C++ code has. Few of the programs settle C++, and a note
 *   that a fixture for both languages has only in C++ can be in none of them.
 * - Two runs at the same time, which are `OverlappingRuns.test.ts`'s.
 */

import { join } from "node:path";

import { beforeAll, describe, expect, it, vi } from "vitest";

import ServeCommand from "../../src/cli/serve/ServeCommand";
import type IFileConfig from "../../src/cli/types/IFileConfig";
import type ITranspilerResult from "../../src/cli/types/ITranspilerResult";
import type IFileResult from "../../src/cnx/types/IFileResult";
import type ITranspileError from "../../src/cnx/types/ITranspileError";
import DiagnosticManifest from "../diagnostics/DiagnosticManifest";
import TestMarkers from "../TestMarkers";
import SourceModule from "../utils/SourceModule";
import CorpusSample from "./CorpusSample";
import type ISampledProgram from "./ISampledProgram";
import RepeatedRuns from "./RepeatedRuns";

/**
 * vitest's budget is for one transpile, and this is two of every program. With
 * coverage, on a laptop with three times as much to do as it has cores, that
 * took 11 minutes. Two hours leave room for one five times slower, and still
 * end a run that hangs.
 */
const LIMIT_MS = 7_200_000;
vi.setConfig({ testTimeout: LIMIT_MS, hookTimeout: LIMIT_MS });

describe("the comparison of two rounds", () => {
  /** `Record` asks for every field, so one that is added joins the cases */
  const ERROR: Record<keyof ITranspileError, unknown> = {
    line: 1,
    column: 0,
    message: "",
    severity: "error",
    sourcePath: "",
    helpText: "",
    declaredAt: undefined,
    aboutItsPosition: undefined,
    cause: undefined,
  };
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

  const program = (
    name: string,
    config: IFileConfig,
    codes: string[] | null = null,
  ): ISampledProgram => ({
    path: name,
    source: name,
    config,
    codes,
    asserted: codes ?? [],
    forms: [],
  });
  const PROGRAMS = [
    program("a", {}, ["E0424"]),
    program("b", {}),
    program("c", { target: "host" }),
  ];

  /** What changes on a server that answers its nth run with `answer(n)` */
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

  it.each(Object.keys(ERROR))(
    "sees a change in an error's %s",
    async (field) => {
      const changed = await changedOn((run) => ({
        errors: [{ ...ERROR, [field]: run }],
      }));
      expect(changed).toHaveLength(3);
    },
  );

  // `Object.entries` finds nothing in a Map or a Set, whatever it holds
  it.each([
    ["the keys of a Map", (run: number) => new Map([[run, 0]])],
    ["the values of a Map", (run: number) => new Map([[0, run]])],
    ["a Set", (run: number) => new Set([run])],
  ])("sees a change in %s", async (_place, holding) => {
    const changed = await changedOn((run) => ({ includes: holding(run) }));
    expect(changed).toHaveLength(3);
  });

  it("sees a change in a run that is rejected both times", async () => {
    const errors = [ERROR];
    const changed = await changedOn((run) => ({
      success: false,
      files: [{ ...FILE, success: false, errors }],
      errors,
      symbolsCollected: run,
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

  it("names the program, the value that changed and what that became", async () => {
    const [changed] = await changedOn(
      () => ({}),
      (run) => (run > 3 ? false : undefined),
    );
    expect(changed).toBe("a: mode: undefined became false");
  });

  it("names the line of a file's code", async () => {
    const [changed] = await changedOn((run) => ({
      files: [FILE, { ...FILE, code: `void f(void);\nint x${run};` }],
    }));
    expect(changed).toBe('a: files.1.code.1: "int x1;" became "int x6;"');
  });

  it("names what a Map has the second time", async () => {
    const includes = new Map<string, number>();
    const [changed] = await changedOn((run) => ({
      includes: new Map(includes.set(`file${run}`, run)),
    }));
    expect(changed).toBe('a: includes.1.0: nothing became "file2"');
  });

  it.each([
    ["an empty list", [], "a list"],
    ["an object", { name: "", source: "" }, "{ name, source }"],
  ])("tells %s from none", async (_kind, target, text) => {
    const [changed] = await changedOn((run) => (run > 3 ? { target } : {}));
    expect(changed).toBe(`a: target: undefined became ${text}`);
  });

  it("names what a list had the first time", async () => {
    const [changed] = await changedOn((run) => ({
      warnings: ["kept", "lost"].slice(0, run > 3 ? 1 : 2),
    }));
    expect(changed).toBe('a: warnings.1: "lost" became nothing');
  });
});

describe("the sample", () => {
  /** A code, a folder, and for each part of a pattern a form that needs it */
  const names = [
    "E0424",
    "tests/basics/",
    "cnx_clamp_bounds_u8",
    "cnx_len",
    "int main(int argc, char *argv[])",
    // Two fixtures have it. A pattern for the types with a width would lose it
    "uintmax_t",
    "// ADR-044: ",
    "/* ADR-045 / Issue #1209: the result is copied into the caller's buffer, which outlives the call",
    "/* MISRA C:2012 Rule 21.15: slice copy unrolled to per-element writes ",
    "/* C11 6.5.15p4, C++ [expr.cond]: each arm of ",
  ];

  it("is refused when it is empty", () => {
    expect(CorpusSample.uncovered([])).toEqual(expect.arrayContaining(names));
  });

  it("is refused when it has nothing for a code, a folder or a form", () => {
    const partial = CorpusSample.programs().filter(
      ({ path, codes, forms }) =>
        !path.startsWith("tests/basics/") &&
        !names.some((name) => codes?.includes(name) || forms.includes(name)),
    );
    expect(CorpusSample.uncovered(partial)).toEqual(
      expect.arrayContaining(names),
    );
  });
});

type TAnswer = Awaited<ReturnType<typeof RepeatedRuns.of>>["first"][number];

/** The codes of its diagnostics. No fixture asserts a warning without one */
const reportedIn = ({ errors, warnings }: ITranspilerResult): string[] => [
  ...new Set([
    ...errors.flatMap(({ message }) =>
      DiagnosticManifest.named(DiagnosticManifest.parseCodes(message)),
    ),
    ...warnings.flatMap((warning) => DiagnosticManifest.parseCodes(warning)),
  ]),
];

/** The codes and the forms that a program was picked for and its answer lacks */
const lacking = ({ program, result }: TAnswer): string[] => {
  const reported = reportedIn(result);
  const written = result.files
    .flatMap(({ code, headerCode }) => [code, headerCode])
    .join("\n");
  return [
    ...(program.codes ?? []).filter((code) => !reported.includes(code)),
    ...program.forms.filter((form) => !written.includes(form)),
  ].map((name) => `${program.path}: no ${name}`);
};

/** The codes that a rejected program's fixture does not assert */
const falseCodes = ({ program, result }: TAnswer): string[] => {
  if (program.codes === null) return [];
  return reportedIn(result)
    .filter((code) => !program.asserted.includes(code))
    .map((code) => `${program.path}: ${code}`);
};

const ran = (mode: boolean | undefined): "c" | "cpp" => (mode ? "cpp" : "c");

/**
 * The lines of a code and its header, white space at their ends aside, and
 * without the includes. An include is spelled for the folder that the output
 * goes to: the test runner writes a snapshot's below `.cnx/tests/`, and a
 * server writes none.
 */
const linesOf = (texts: string[]): string[] =>
  texts.flatMap((text) =>
    text
      .trim()
      .split("\n")
      .map((line) => line.trimEnd())
      .filter((line) => !line.startsWith("#include ")),
  );

/** The first line of its code or its header that its fixture's snapshots lack */
const unlikeSnapshots = ({ program, result, mode }: TAnswer): string[] => {
  if (program.codes !== null) return [];
  if (!result.success) return [`${program.path}: rejected`];
  // A fixture for C++ alone has no snapshot of what it is in C
  if (!TestMarkers.modesOf(program.source).includes(ran(mode))) return [];
  const full = join(SourceModule.rootDir, program.path);
  const file = result.files.find(({ sourcePath }) => sourcePath === full);
  const expected = linesOf(
    CorpusSample.expectedOutput(program.path, ran(mode)),
  );
  const actual = linesOf([file?.code ?? "", file?.headerCode ?? ""]);
  const at = [...expected, ...actual].findIndex(
    (_, line) => (expected[line] ?? "") !== (actual[line] ?? ""),
  );
  if (at === -1) return [];
  return [
    `${program.path}: "${actual[at] ?? ""}", not "${expected[at] ?? ""}"`,
  ];
};

/** Each line of a comparison opens with the path of its program */
const pathsIn = (lines: readonly string[]): string[] =>
  lines.map((line) => line.split(": ")[0]);

describe("a program transpiled again on the server's transpiler", () => {
  let runs: Awaited<ReturnType<typeof RepeatedRuns.of>>;

  beforeAll(async () => {
    runs = await RepeatedRuns.of(
      CorpusSample.programs(),
      ServeCommand.transpilerFor,
    );
  });

  it("answers what it answered the first time", () => {
    expect(runs.changed).toEqual([]);
  });

  it("would be named if its second answer were another", async () => {
    const programs = runs.first.map((answer) => answer.program);
    // The second round asks for the last program first
    const asked = [...runs.first, ...[...runs.first].reverse()];
    let run = -1;
    const { changed } = await RepeatedRuns.of(programs, () => ({
      transpile: async () => {
        run += 1;
        return { ...asked[run].result, filesProcessed: run };
      },
      isCppMode: () => asked[run].mode,
    }));
    expect(pathsIn(changed)).toEqual(programs.map(({ path }) => path));
  });

  it("is one of a sample with every code, every form and each folder directly under tests/", () => {
    const programs = runs.first.map((answer) => answer.program);
    expect(CorpusSample.uncovered(programs)).toEqual([]);
  });

  it("has the codes and the forms it was picked for", () => {
    expect(runs.first.flatMap(lacking)).toEqual([]);
  });

  it("would lack each of them with nothing in its answer", () => {
    const names = runs.first.flatMap(({ program }) => [
      ...(program.codes ?? []),
      ...program.forms,
    ]);
    const nothing = { errors: [], warnings: [], files: [] };
    const found = runs.first.flatMap((answer) =>
      lacking({ ...answer, result: { ...answer.result, ...nothing } }),
    );
    expect(found).toHaveLength(names.length);
  });

  it("has no code that its fixture does not assert, if it is rejected", () => {
    expect(runs.first.flatMap(falseCodes)).toEqual([]);
  });

  const E0000 = { line: 1, column: 0, message: "error[E0000]: " };
  it.each([
    [
      "error",
      { errors: [{ ...E0000, severity: "error" as const }], warnings: [] },
    ],
    ["warning", { errors: [], warnings: [E0000.message] }],
  ])("would be named for a false %s, if it is rejected", (_kind, answered) => {
    const rejected = runs.first.filter(({ program }) => program.codes !== null);
    const found = runs.first.flatMap((answer) =>
      falseCodes({ ...answer, result: { ...answer.result, ...answered } }),
    );
    expect(pathsIn(found)).toEqual(rejected.map(({ program }) => program.path));
  });

  it("has the code and the header of its fixture's snapshots", () => {
    expect(runs.first.flatMap(unlikeSnapshots)).toEqual([]);
  });

  it.each(["code", "headerCode"])(
    "would differ with another %s, if there is a snapshot of the mode it ran in",
    (text) => {
      const compared = runs.first
        .filter(({ program, mode }) => {
          const [code] = CorpusSample.expectedOutput(program.path, ran(mode));
          return program.codes === null && code !== "";
        })
        .map(({ program }) => program.path);
      const found = runs.first.flatMap((answer) => {
        const files = answer.result.files.map((file) => ({
          ...file,
          [text]: "another",
        }));
        return unlikeSnapshots({
          ...answer,
          result: { ...answer.result, files },
        });
      });
      expect(pathsIn(found)).toEqual(compared);
    },
  );

  it("is one of a sample that warns, and that first settles no mode", () => {
    // When either fails, `CorpusSample` has to name another program for it
    const uncoded = runs.first
      .flatMap(({ result }) => result.warnings)
      .filter((warning) => DiagnosticManifest.parseCodes(warning).length === 0);
    expect(uncoded).not.toEqual([]);
    expect(runs.first[0].mode).toBeUndefined();
    expect(runs.first.some(({ mode }) => mode !== undefined)).toBe(true);
  });
});
