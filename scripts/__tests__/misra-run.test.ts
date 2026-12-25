/**
 * Unit tests for MisraRun: which files a run analyzes, and that a failure is
 * reported by every run. A stand-in plays cppcheck, so they need none.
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
  let failWith: Partial<IExecFailure> | null;

  const runner: IProcessRunner = {
    run: async (_command, args) => {
      const file = args.at(-1)!;
      analyzed.push(file);
      during(file);
      if (failWith !== null) {
        return {
          message: "failed",
          stdout: "",
          stderr: "",
          status: undefined,
          signal: undefined,
          ...failWith,
        };
      }
      const names = dumpNames(file).map(
        (name, index) => `    <file index="${index}" name="${name}"/>`,
      );
      writeFileSync(`${file}.dump`, ["<dump>", ...names].join("\n"), "utf-8");
      const rule = /violates (\S+)/.exec(readFileSync(file, "utf-8"));
      return rule === null
        ? null
        : {
            message: "",
            stdout: "",
            stderr: `${file}:1:1: style: misra violation [${rule[1]}]`,
            status: 1,
            signal: undefined,
          };
    },
  };

  function run(changes: Partial<IMisraRunOptions> = {}) {
    analyzed = [];
    return MisraRun.run(runner, {
      files,
      argsFor: (file) => ["-I", dir, file],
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
    failWith = null;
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
    expect(everyTool).toHaveBeenCalledTimes(files.length);
    expect(start).toHaveBeenCalledTimes(files.length);
  });

  it("analyzes only the file that changed", async () => {
    await run();
    writeFileSync(files[1]!, "int y;\n", "utf-8");
    await run();
    expect(analyzed).toEqual([files[1]]);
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
    ["was stopped", { signal: "SIGTERM", message: "stopped" }, "stopped"],
    ["had another exit status", { status: 2, stderr: "bad" }, "bad"],
    [
      "stopped at an #error",
      { status: 1, stderr: "[preprocessorErrorDirective]" },
      "[preprocessorErrorDirective]",
    ],
    ["wrote no dump", { status: 1 }, "MisraDump checked nothing"],
  ])("fails, every run, when cppcheck %s", async (_what, how, message) => {
    failWith = how;
    for (const failures of [await run(), await run()]) {
      expect(failures).toHaveLength(2);
      expect(failures[0]!.message).toContain(message);
    }
    expect(analyzed).toEqual(files);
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
