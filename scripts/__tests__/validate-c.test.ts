/**
 * Unit tests for ValidateC: it starts every check it was asked for, on every
 * file and for that file's target, and it fails for whatever a check reports.
 * Stand-ins play the tools and the compilers.
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type IExecFailure from "../../src/cnx/utils/types/IExecFailure";
import MISRA_GUARDS from "../misra-guards/MISRA_GUARDS";
import MisraGuards from "../misra-guards/MisraGuards";
import type TAnalysisTool from "../types/TAnalysisTool";
import FileScanner from "../utils/FileScanner";
import CppcheckInstall from "../validate-c/CppcheckInstall";
import ValidateC from "../validate-c/ValidateC";
import StandIns from "./StandIns";
import StandInTools from "./StandInTools";

const TOOLS: readonly TAnalysisTool[] = [
  "cppcheck",
  "clang-tidy",
  "misra",
  "flawfinder",
];

/** The macro each stand-in compiler has for its architecture. */
const COMPILERS: Readonly<Record<string, string>> = {
  "": "__HOST__",
  "arm-none-eabi-": "__ARM_STAND_IN",
  "avr-": "__AVR_STAND_IN",
};

/** The rules that MISRA_GUARDS leaves to cppcheck's addon. */
const GUARDED_RULES = MisraGuards.addonRules(MISRA_GUARDS);

const PLAIN = "void main() { }";
const CORTEX = `#pragma target cortex-m7\n${PLAIN}`;
const NO_COMPILER = `#pragma target esp32c5\n${PLAIN}`;

/** Which check a command line belongs to. */
function toolOf(call: readonly string[]): TAnalysisTool {
  if (call.includes("--addon=misra")) return "misra";
  return TOOLS.find((tool) => tool === call[0])!;
}

/** The names of the generated files that a command line is over. */
function filesIn(call: readonly string[]): string[] {
  return call
    .filter((argument) => /\/corpus\/.*\.test\.\w+$/.test(argument))
    .map((path) => basename(path));
}

describe("ValidateC", () => {
  let dir: string;
  let corpus: string;
  let printed: string[];

  /** A program, and the text of what was generated from it. */
  function program(
    name: string,
    source: string,
    generated: Readonly<Record<string, string>> = {
      c: "int x;\n",
      cpp: "int x;\n",
    },
  ): void {
    writeFileSync(join(corpus, `${name}.test.cnx`), `${source}\n`, "utf-8");
    for (const [extension, text] of Object.entries(generated)) {
      const path = join(corpus, `${name}.test.${extension}`);
      writeFileSync(path, text, "utf-8");
    }
  }

  /** Put the compilers of these targets on the PATH, and nothing else. */
  function install(...prefixes: readonly string[]): void {
    for (const prefix of prefixes) {
      for (const name of ["gcc", "g++"]) {
        StandIns.program(
          join(dir, "bin"),
          `${prefix}${name}`,
          `echo "#define ${COMPILERS[prefix]} 1"
{
  echo '#include <...> search starts here:'
  echo " /headers/of/${prefix}gcc"
  echo 'End of search list.'
} >&2`,
        );
      }
    }
  }

  /** Give the stand-in cppcheck an addon that checks these rules. */
  function addonWith(rules: readonly string[]): void {
    writeFileSync(
      join(dir, "share/cppcheck/addons/misra.py"),
      rules
        .map((rule) => `def misra_${rule.replace(".", "_")}(self):\n`)
        .join(""),
      "utf-8",
    );
  }

  /** The files MISRA analyzes in a run that is not a full one. */
  async function analyzedByMisra(): Promise<string[]> {
    const { filesOf, passed } = await validate(["misra"], undefined, false);
    expect(passed).toBe(true);
    return filesOf("misra");
  }

  /** Runs these checks over the corpus with these tools. */
  async function validate(
    tools: readonly TAnalysisTool[] = TOOLS,
    endOf: (
      args: readonly string[],
      command: string,
    ) => IExecFailure | null = StandInTools.endOf,
    full = true,
  ) {
    const { runner, calls } = StandIns.runner(endOf);
    // As the test runner lists them: each with the `.cnx` that it is of
    const generated = [".test.c", ".test.cpp"]
      .flatMap((extension) => FileScanner.findFiles(corpus, extension))
      .map((path) => {
        const source = path.replace(/\.(?:c|cpp)$/, ".cnx");
        return { path, source, folders: [] };
      });
    const passed = await ValidateC.run(
      runner,
      {
        includeDir: join(corpus, "include"),
        generated,
        misraResults: join(dir, "misra.json"),
      },
      { tools, full },
    );
    const callsOf = (tool: TAnalysisTool) =>
      calls.filter((call) => toolOf(call) === tool);
    const filesOf = (tool: TAnalysisTool) =>
      callsOf(tool)
        .flatMap(filesIn)
        .sort((a, b) => a.localeCompare(b));
    return { calls, callsOf, filesOf, passed };
  }

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), "cnx-validate-c-"));
    corpus = join(dir, "corpus");
    for (const folder of ["bin", "share/cppcheck/addons", "corpus"]) {
      mkdirSync(join(dir, folder), { recursive: true });
    }
    // The root of the project the programs are in
    writeFileSync(join(corpus, "package.json"), "{}\n", "utf-8");
    // cppcheck runs through the runner. Its place on the PATH leads to its
    // addon, which has every rule that a guard names. Without a Python for the
    // addon, no result is remembered.
    StandIns.program(join(dir, "bin"), "cppcheck", "echo Cppcheck 0.0");
    StandIns.program(join(dir, "bin"), "python3", "echo Python 3.0");
    addonWith(GUARDED_RULES);
    vi.stubEnv("PATH", `${join(dir, "bin")}:${process.env.PATH}`);
    install(...Object.keys(COMPILERS));

    printed = [];
    for (const stream of ["log", "error"] as const) {
      vi.spyOn(console, stream).mockImplementation((line = "") => {
        printed.push(line);
      });
    }
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    rmSync(dir, { recursive: true, force: true });
  });

  it("starts each check on every file, whatever its name and its folder", async () => {
    program("plain", PLAIN);
    // cppcheck and MISRA left out files with this ending, and two were valid
    program("preserve-on-error", PLAIN);
    // MISRA left out this one, for a false finding that cppcheck no longer has
    program("uri-exception", PLAIN);
    mkdirSync(join(corpus, "deep/er"), { recursive: true });
    program("deep/er/cortex", CORTEX);
    const c = [
      "cortex.test.c",
      "plain.test.c",
      "preserve-on-error.test.c",
      "uri-exception.test.c",
    ];
    const cpp = c.map((name) => `${name}pp`);
    const both = [...c, ...cpp].sort((a, b) => a.localeCompare(b));

    const { filesOf, passed } = await validate();
    expect(printed.filter((line) => /FAIL|SKIP/.test(line))).toEqual([]);
    expect(passed).toBe(true);
    expect(filesOf("cppcheck")).toEqual(both);
    expect(filesOf("clang-tidy")).toEqual(both);
    expect(filesOf("misra")).toEqual(c);
    expect(filesOf("flawfinder")).toEqual(both);
  });

  it.each(TOOLS)(
    "starts only %s when that is what it is asked for",
    async (tool) => {
      program("plain", PLAIN);
      const { calls } = await validate([tool]);
      expect(new Set(calls.map(toolOf))).toEqual(new Set([tool]));
    },
  );

  it.each<[TAnalysisTool, string]>([
    ["cppcheck", "-D__ARM_STAND_IN=1"],
    ["clang-tidy", "/headers/of/arm-none-eabi-gcc"],
    ["misra", "-D__ARM_STAND_IN=1"],
  ])("tells %s what each file is for", async (tool, fact) => {
    program("plain", PLAIN, { c: "int x;\n" });
    program("cortex", CORTEX, { c: "int x;\n" });
    const { callsOf } = await validate([tool]);
    const isForCortex = callsOf(tool).flatMap((call) =>
      filesIn(call).map((name) => [name, call.includes(fact)]),
    );
    expect(Object.fromEntries(isForCortex)).toEqual({
      "plain.test.c": false,
      "cortex.test.c": true,
    });
  });

  it.each<TAnalysisTool>(["cppcheck", "clang-tidy", "misra"])(
    "gives %s the target compiler's header folders",
    async (tool) => {
      program("cortex", CORTEX, { c: "int x;\n" });
      const { callsOf } = await validate([tool]);
      const calls = callsOf(tool).filter((call) =>
        filesIn(call).includes("cortex.test.c"),
      );
      expect(calls.length).toBeGreaterThan(0);
      for (const call of calls) {
        expect(call).toEqual(
          expect.arrayContaining(["-I", "/headers/of/arm-none-eabi-gcc"]),
        );
      }
    },
  );

  it.each<TAnalysisTool>(["cppcheck", "misra"])(
    "gives %s the host compiler's header folders",
    async (tool) => {
      program("plain", PLAIN, { c: "int x;\n" });
      const { callsOf } = await validate([tool]);
      const calls = callsOf(tool).filter((call) =>
        filesIn(call).includes("plain.test.c"),
      );
      expect(calls.length).toBeGreaterThan(0);
      for (const call of calls) {
        expect(call).toEqual(expect.arrayContaining(["-I", "/headers/of/gcc"]));
      }
    },
  );

  it("passes each fixture project's include folders to every tool", async () => {
    writeFileSync(
      join(corpus, "compile_commands.json"),
      JSON.stringify([
        { directory: ".", file: "main.c", command: "cc -I vendor -c main.c" },
      ]),
      "utf-8",
    );
    writeFileSync(join(corpus, "main.c"), "int main(void) { return 0; }\n");
    mkdirSync(join(corpus, "vendor"));
    writeFileSync(
      join(corpus, "vendor/board.h"),
      "static inline int board(void) { return 1; }\n",
    );
    program(
      "database",
      "#pragma target host\n#include <board.h>\nvoid main() { }",
      {
        c: "#include <board.h>\nint x;\n",
        cpp: "#include <board.h>\nint x;\n",
      },
    );
    const { callsOf, passed } = await validate();
    expect(passed).toBe(true);
    const vendor = ["-I", join(corpus, "vendor")];
    for (const tool of ["cppcheck", "clang-tidy", "misra"] as const) {
      const calls = callsOf(tool).filter((call) => filesIn(call).length > 0);
      expect(calls.length).toBeGreaterThan(0);
      for (const call of calls) {
        expect(call).toEqual(expect.arrayContaining(vendor));
      }
    }
  });

  it.each(TOOLS)("fails for what %s finds, and prints it", async (tool) => {
    program("plain", PLAIN);
    program("broken", PLAIN, { c: `${StandInTools.FAULTS[tool]}\n` });
    const { passed } = await validate();
    expect(passed).toBe(false);
    const failures = printed.filter((line) => line.startsWith("FAIL"));
    expect(failures).toHaveLength(1);
    const finding = printed[printed.indexOf(failures[0]!) + 1];
    expect(finding).toMatch(/^ {2}\/.*\/corpus\/broken\.test\.c:1:/);
    expect(printed.at(-1)).toBe("1 validation failure(s)");
  });

  // clang-tidy 22 printed its usage, and after that why it had stopped
  it.each<[string, string[], string[]]>([
    [
      "an error rather than the lines before it",
      ["USAGE", "a", "b", "c", "d", "e", "Error: it stopped"],
      ["USAGE", "a", "b", "c", "Error: it stopped"],
    ],
    [
      "the first line, whatever comes after it",
      ["about", "a", ..."12345".split("").map((name) => `${name}: error: no`)],
      ["about", ..."1234".split("").map((name) => `${name}: error: no`)],
    ],
  ])("prints %s", async (_what, lines, expected) => {
    program("plain", PLAIN, { c: "int x;\n" });
    const stdout = lines.join("\n");
    await validate(["flawfinder"], () => StandIns.end({ status: 1, stdout }));
    const report = printed.slice(printed.indexOf("FAIL [flawfinder] 1 files"));
    expect(report.slice(1, report.indexOf(""))).toEqual(
      expected.map((line) => `  ${line}`),
    );
  });

  // What #1057 and #1811 found: a tool that says nothing passed every file
  it.each(TOOLS)(
    "fails when %s says nothing about a file that is wrong",
    async (tool) => {
      program("plain", PLAIN);
      const { passed } = await validate([tool], () => null);
      expect(passed).toBe(false);
      expect(printed.join("\n")).toContain("silence about the other files");
    },
  );

  it("remembers what was clean for MISRA, and a full run does not ask", async () => {
    program("plain", PLAIN);
    expect(await analyzedByMisra()).toEqual(["plain.test.c"]);
    expect(await analyzedByMisra()).toEqual([]);
    const { filesOf } = await validate(["misra"]);
    expect(filesOf("misra")).toEqual(["plain.test.c"]);
  });

  it("remembers nothing of another cppcheck", async () => {
    program("plain", PLAIN);
    expect(await analyzedByMisra()).toEqual(["plain.test.c"]);
    StandIns.program(join(dir, "bin"), "cppcheck", "echo Cppcheck 0.1");
    expect(await analyzedByMisra()).toEqual(["plain.test.c"]);
  });

  // #1610: the registry says that cppcheck watches these rules
  it("fails for a guarded rule that the addon does not check", async () => {
    program("plain", PLAIN);
    addonWith(GUARDED_RULES.slice(1));
    const { passed } = await validate(["misra"]);
    expect(passed).toBe(false);
    expect(printed.filter((line) => line.includes("has no check for"))).toEqual(
      [
        `  MISRA_GUARDS names cppcheck as the guard for Rule ${GUARDED_RULES[0]}, and this addon has no check for it`,
      ],
    );
  });

  it("fails when cppcheck's MISRA addon is nowhere", async () => {
    program("plain", PLAIN);
    // Not where a package puts it either, where this machine can have one
    vi.spyOn(CppcheckInstall, "addonDirs").mockReturnValue(["/nowhere"]);
    const { passed } = await validate(["misra"]);
    expect(passed).toBe(false);
    expect(printed.join("\n")).toContain(
      "cppcheck's MISRA addon is in none of /nowhere",
    );
  });

  // clang-tidy exits 0 when it has only warnings, and they are dropped
  it("says that it does not report clang-tidy's warnings", async () => {
    program("plain", PLAIN);
    await validate(["clang-tidy"]);
    expect(printed).toContain(
      "Running clang-tidy on 2 files, for errors only: its warnings are not reported (#1126)...",
    );
  });

  it("fails a file whose target has no compiler", async () => {
    program("plain", PLAIN);
    program("no-compiler", NO_COMPILER, { c: "int x;\n" });
    const { passed } = await validate(["cppcheck"]);
    expect(passed).toBe(false);
    expect(printed).toContain(
      `FAIL [target] ${join(corpus, "no-compiler.test.c")}`,
    );
  });

  it("prints each file it skips, and how many there are", async () => {
    program("plain", PLAIN);
    program(
      "no-compiler",
      `// test-transpile-only\n// test-uncompilable\n${NO_COMPILER}`,
      { c: "int x;\n" },
    );
    program(
      "no-program-compiles-it",
      `// test-transpile-only\n// test-uncompilable\n${PLAIN}`,
      { c: `${StandInTools.FAULTS["clang-tidy"]}\n` },
    );
    const { passed } = await validate();
    expect(passed).toBe(true);
    expect(printed).toEqual(
      expect.arrayContaining([
        `SKIP [target] ${join(corpus, "no-compiler.test.c")}`,
        "  target 'esp32c5' names no toolchain",
        `SKIP [clang-tidy] ${join(corpus, "no-program-compiles-it.test.c")}`,
        "2 file(s) could not be analyzed and do not fail the check: their fixtures are marked test-transpile-only and test-uncompilable",
      ]),
    );
  });

  it("fails a transpile-only fixture that can compile", async () => {
    program("can-compile", `// test-transpile-only\n${PLAIN}`, {
      c: `${StandInTools.FAULTS["clang-tidy"]}\n`,
    });
    const { passed } = await validate(["clang-tidy"]);
    expect(passed).toBe(false);
    expect(printed).toContain(
      `FAIL [clang-tidy] ${join(corpus, "can-compile.test.c")}`,
    );
    expect(printed.join("\n")).not.toContain("SKIP [clang-tidy]");
  });

  it("starts nothing on a machine without a target's compiler", async () => {
    program("plain", PLAIN);
    vi.stubEnv("PATH", join(dir, "bin"));
    rmSync(join(dir, "bin/avr-gcc"));
    const { calls, passed } = await validate();
    expect(passed).toBe(false);
    expect(calls).toEqual([]);
    expect(printed.at(-1)).toMatch(
      /^Error: the target matrix cannot compile for every target:\n {2}atmega328p/,
    );
  });

  it("does not need the compilers for flawfinder alone", async () => {
    program("plain", PLAIN);
    vi.stubEnv("PATH", "/nowhere");
    const { filesOf, passed } = await validate(["flawfinder"]);
    expect(passed).toBe(true);
    expect(filesOf("flawfinder")).toEqual(["plain.test.c", "plain.test.cpp"]);
  });

  it("fails when there is nothing to check", async () => {
    const { calls, passed } = await validate();
    expect(passed).toBe(false);
    expect(calls).toEqual([]);
  });
});
