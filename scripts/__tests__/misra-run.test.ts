/**
 * Unit tests for MisraRun: which files a run analyzes, that a failure is
 * reported by every run, and that a cppcheck which fails its own check decides
 * nothing. A stand-in plays cppcheck, so they need none.
 */
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import IExecFailure from "../../src/cnx/utils/types/IExecFailure";
import IMisraRunOptions from "../types/IMisraRunOptions";
import IProcessRunner from "../types/IProcessRunner";
import MisraBaseline from "../misra-baseline";
import MisraRun from "../validate-c/MisraRun";
import ToolRun from "../validate-c/ToolRun";
import StandIns from "./StandIns";
import StandInTools from "./StandInTools";

const VIOLATION = "misra-c2012-17.7";
const BASELINED = [...MisraBaseline.BASELINE.keys()][0]!;

describe("MisraRun", () => {
  let dir: string;
  let files: string[];
  let analyzed: string[];
  /** Called with each file as the stand-in reads it. */
  let during: (file: string) => void;
  /** The files the stand-in's dump names, for a file. */
  let dumpNames: (file: string) => string[];
  /** What the dump has of the code. */
  let analysis: string;
  let failWith: Partial<IExecFailure> | null;
  /** How cppcheck ends for the file of its own check. */
  let control: (args: readonly string[]) => IExecFailure | null;

  const working = (args: readonly string[]) =>
    StandInTools.endOf(args, "cppcheck");

  const runner: IProcessRunner = {
    run: async (_command, args) => {
      const file = args.at(-1)!;
      if (!files.includes(file)) return control(args);
      analyzed.push(file);
      during(file);
      const names = dumpNames(file).map(
        (name, index) => `    <file index="${index}" name="${name}"/>`,
      );
      writeFileSync(
        `${file}.dump`,
        ["<dumps>", ...names, analysis, "</dumps>"].join("\n"),
        "utf-8",
      );
      if (failWith !== null) return StandIns.end(failWith);
      const rule = /violates (\S+)/.exec(readFileSync(file, "utf-8"));
      return rule === null
        ? null
        : StandIns.end({
            stderr: `${file}:1:1: style: misra violation [${rule[1]}]`,
            status: 1,
          });
    },
  };

  function run(changes: Partial<IMisraRunOptions> = {}) {
    analyzed = [];
    return MisraRun.run(runner, {
      files,
      argsFor: (file) => ["-I", dir, file],
      argsForControl: (file) => ["--addon=misra", file],
      storePath: join(dir, "store.json"),
      sharedKey: "shared",
      full: false,
      ...changes,
    });
  }

  beforeEach(() => {
    vi.spyOn(console, "log").mockImplementation(() => {});
    dir = mkdtempSync(join(tmpdir(), "cnx-misra-run-"));
    files = ["a", "b"].map((name) => join(dir, `${name}.test.c`));
    for (const file of files) writeFileSync(file, "int x;\n", "utf-8");
    during = () => {};
    dumpNames = (file) => [file];
    analysis = '<dump cfg="">\n</dump>';
    failWith = null;
    control = working;
  });

  afterEach(() => {
    vi.restoreAllMocks();
    rmSync(dir, { recursive: true, force: true });
  });

  it("analyzes every file once, and none again when nothing changed", async () => {
    expect(await run()).toEqual([]);
    expect(analyzed).toEqual(files);
    expect(await run()).toEqual([]);
    expect(analyzed).toEqual([]);
    expect(console.log).toHaveBeenLastCalledWith(
      "  MISRA: 0 to analyze, 2 unchanged since a clean result",
    );
  });

  it("gives cppcheck the time every tool gets", async () => {
    const start = vi.spyOn(runner, "run");
    const everyTool = vi.spyOn(ToolRun, "run");
    await run();
    expect(everyTool).toHaveBeenCalledTimes(files.length + 1);
    expect(start).toHaveBeenCalledTimes(files.length + 1);
  });

  it("analyzes only the file that changed", async () => {
    await run();
    writeFileSync(files[1]!, "int y;\n", "utf-8");
    await run();
    expect(analyzed).toEqual([files[1]]);
  });

  it("keeps clean results for a header whose comment mentions #include's", async () => {
    const header = join(dir, "limits.h");
    const nested = join(dir, "nested.h");
    writeFileSync(
      header,
      "/*\n   #include's protect themselves */\n#include <nested.h>\n",
      "utf-8",
    );
    writeFileSync(nested, "typedef int deep;\n", "utf-8");
    writeFileSync(files[0]!, '#include "limits.h"\nint x;\n', "utf-8");
    expect(await run()).toEqual([]);
    expect(analyzed).toEqual(files);
    expect(await run()).toEqual([]);
    expect(analyzed).toEqual([]);
    writeFileSync(nested, "typedef long deep;\n", "utf-8");
    expect(await run()).toEqual([]);
    expect(analyzed).toEqual([files[0]]);
  });

  it.each<[string, Partial<IMisraRunOptions>]>([
    ["another shared key", { sharedKey: "other" }],
    ["no shared key", { sharedKey: null }],
    ["other arguments", { argsFor: (file) => ["-DX", file] }],
    ["a full run", { full: true }],
  ])("analyzes every file with %s", async (_what, changes) => {
    await run();
    await run(changes);
    expect(analyzed).toEqual(files);
  });

  it("remembers what a full run found clean", async () => {
    await run({ full: true });
    await run();
    expect(analyzed).toEqual([]);
  });

  // Its silence about the files was remembered as clean results, and the next
  // run, with a cppcheck that works, passed on them (#1811)
  it("analyzes and remembers nothing when cppcheck fails its own check", async () => {
    control = () => null;
    const failures = await run();
    expect(failures.map((failure) => failure.file)).toEqual([
      "control",
      "control",
    ]);
    expect(analyzed).toEqual([]);
    control = working;
    expect(await run()).toEqual([]);
    expect(analyzed).toEqual(files);
  });

  it("does not pass on what it remembers when cppcheck fails its own check", async () => {
    await run();
    control = () => null;
    expect(await run()).toHaveLength(2);
    // And what it remembers is still there for a cppcheck that works
    control = working;
    await run();
    expect(analyzed).toEqual([]);
  });

  it("reports a violation in every run, in the order of the files", async () => {
    for (const file of files) {
      writeFileSync(file, `// violates ${VIOLATION}\n`, "utf-8");
    }
    const first = await run();
    expect(first.map((failure) => failure.file)).toEqual(files);
    expect(first[0]!.message).toContain(VIOLATION);
    expect(await run()).toEqual(first);
    expect(analyzed).toEqual(files);
  });

  it("remembers a file whose only findings are baselined", async () => {
    writeFileSync(files[0]!, `// violates ${BASELINED}\n`, "utf-8");
    expect(await run()).toEqual([]);
    await run();
    expect(analyzed).toEqual([]);
  });

  it.each<[string, Partial<IExecFailure>, string]>([
    ["was stopped", { signal: "SIGTERM" }, "how it ended"],
    ["had another exit status", { status: 2, stderr: "bad" }, "bad"],
  ])("fails, every run, when cppcheck %s", async (_what, how, message) => {
    failWith = how;
    for (const failures of [await run(), await run()]) {
      expect(failures).toHaveLength(2);
      expect(failures[0]!.message).toContain(message);
    }
    expect(analyzed).toEqual(files);
  });

  // Its exit status is the same 1 as for a finding that does not matter, so
  // each of these passed, except the first (#1147, #1811)
  it.each([
    "preprocessorErrorDirective",
    "syntaxError",
    "unknownMacro",
    // The addon itself broke
    "internalError",
    // cppcheck 2.19 stops for these too, and 2.13 does not know them
    "missingFile",
    "unhandledChar",
  ])(
    "fails a file cppcheck stopped at with [%s], and says where",
    async (id) => {
      const stop = `a.test.c:7:1: error: it stopped here [${id}]`;
      const style = "a.test.c:2:1: style: of no interest [unreadVariable]";
      for (const stream of ["stdout", "stderr"]) {
        failWith = { status: 1, [stream]: `${style}\n${stop}\n` };
        const [failure] = await run();
        expect(failure).toEqual({
          tool: "MISRA",
          file: files[0],
          message: stop,
        });
      }
    },
  );

  // It says so of a single expression, and the rest of the file is checked
  it("passes a file with an expression the addon knows too little of", async () => {
    const stderr = "a.test.c:7:1: error: of an unknown type [misra-config]";
    failWith = { status: 1, stderr };
    expect(await run()).toEqual([]);
  });

  // A comment in the file can suppress the error that stopped cppcheck, and
  // then it exits 0
  it.each<[string, Partial<IExecFailure> | null]>([
    ["exited 0", null],
    ["exited 1", { status: 1 }],
  ])("fails a file cppcheck analyzed nothing of and %s", async (_what, how) => {
    analysis = "";
    failWith = how;
    for (const failures of [await run(), await run()]) {
      expect(failures).toHaveLength(2);
      expect(failures[0]!.message).toBe(
        "cppcheck analyzed nothing in this file",
      );
    }
  });

  it("does not remember a file that changed during its analysis", async () => {
    const violation = `// violates ${VIOLATION}\n`;
    writeFileSync(files[0]!, violation, "utf-8");
    during = (file) => writeFileSync(file, "int changed;\n", "utf-8");
    expect(await run()).toEqual([]);
    // Clean is what it changed to, and it changes back
    during = () => {};
    writeFileSync(files[0]!, violation, "utf-8");
    expect(await run()).toHaveLength(1);
  });

  it.each<[string, () => string[]]>([
    ["a file the key does not cover", () => ["/elsewhere/hidden.h"]],
    ["no files at all", () => []],
  ])("does not remember a dump that names %s", async (_what, names) => {
    dumpNames = names;
    await run();
    await run();
    expect(analyzed).toEqual(files);
  });

  it("removes the dump it read", async () => {
    await run();
    expect(existsSync(`${files[0]}.dump`)).toBe(false);
  });
});
