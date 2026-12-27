/**
 * Unit tests for CFileArguments: what cppcheck is told about a file's target.
 * A stand-in plays each compiler where the rule is what matters. The real ones
 * are asked where the question is what they say.
 */
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type IGccToolchain from "../../src/cnx/utils/types/IGccToolchain";
import NodeFileSystem from "../../src/cnx/PARSE/1-Discover/NodeFileSystem";
import TargetMatrix from "../TargetMatrix";
import CFileArguments from "../validate-c/CFileArguments";
import StandIns from "./StandIns";

const matrix = new TargetMatrix(NodeFileSystem.instance);

const PART = StandIns.toolchain("part");

const PREDEFINED = `#define __arm__ 1
#define __ARM_ARCH 7
#define __ARM_ARCH_PROFILE 77
#define __thumb2__ 1
#define __ARM_SIZEOF_WCHAR_T 4
#define __SIZEOF_INT__ 4
#define __INT_WIDTH__ 32
#define __ATOMIC_RELAXED 0
#define __GNUC__ 13
#define __INT8_C(c) c
#define __AVR_DEVICE_NAME__ a_part
`;

describe("CFileArguments", () => {
  let dir: string;

  function file(text: string): string {
    const path = join(dir, "a.test.c");
    writeFileSync(path, text, "utf-8");
    return path;
  }

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), "cnx-c-file-arguments-"));
    StandIns.program(
      dir,
      "part-gcc",
      `echo "$@" >> "${dir}/calls"\ncat "${dir}/predefined"`,
    );
    StandIns.program(
      dir,
      "gcc",
      `if echo "$*" | grep -q -- '-dM'; then
  cat "${dir}/predefined"
elif echo "$*" | grep -q -- '-x c++'; then
  {
    echo '#include <...> search starts here:'
    echo ' /headers/host-cxx'
    echo 'End of search list.'
  } >&2
else
  {
    echo '#include <...> search starts here:'
    echo ' /headers/host-c'
    echo 'End of search list.'
  } >&2
fi`,
    );
    writeFileSync(join(dir, "predefined"), PREDEFINED, "utf-8");
    vi.stubEnv("PATH", `${dir}:${process.env.PATH}`);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    rmSync(dir, { recursive: true, force: true });
  });

  it("takes the host's sizes, widths and memory orders, and nothing else", () => {
    expect(CFileArguments.hostDataModel()).toEqual([
      "-D__SIZEOF_INT__=4",
      "-D__INT_WIDTH__=32",
      "-D__ATOMIC_RELAXED=0",
    ]);
  });

  // It is in the arguments of every file, and the host's compiler is found in
  // the target catalog, which is parsed for each question
  it("finds the host's data model once", () => {
    const first = CFileArguments.hostDataModel();
    const asked = vi.spyOn(TargetMatrix.prototype, "hostToolchain");
    expect(CFileArguments.hostDataModel()).toEqual(first);
    expect(asked).not.toHaveBeenCalled();
  });

  it("takes the macros a compiler names after its architecture, and no data model", () => {
    expect(CFileArguments.target(PART)).toEqual([
      "-D__arm__=1",
      "-D__ARM_ARCH=7",
      "-D__ARM_ARCH_PROFILE=77",
      "-D__thumb2__=1",
      "-D__AVR_DEVICE_NAME__=a_part",
    ]);
  });

  it("asks the compiler once for each part", () => {
    const part = { ...PART, archFlags: ["-mcpu=b"] };
    const first = CFileArguments.target(part);
    expect(CFileArguments.target({ ...part })).toEqual(first);
    CFileArguments.target({ ...part, archFlags: ["-mcpu=c"] });
    expect(readFileSync(join(dir, "calls"), "utf-8").split("\n")).toEqual([
      expect.stringMatching(/^-mcpu=b /),
      expect.stringMatching(/^-mcpu=c /),
      "",
    ]);
  });

  it("gives a target that has ARM's header the folder of it", () => {
    const withHeader = StandIns.toolchain("part", true);
    expect(CFileArguments.target(withHeader)).toEqual([
      ...TargetMatrix.cmsisArguments(withHeader),
      ...CFileArguments.target(PART),
    ]);
  });

  it("gives cppcheck the compiler's header folders for C and C++, host included", () => {
    StandIns.program(
      dir,
      "folders-gcc",
      `{
  echo '#include <...> search starts here:'
  echo ' /headers/folders'
  echo 'End of search list.'
} >&2`,
    );
    const targetRow = matrix
      .allRows()
      .find((row) => TargetMatrix.cellName(row) !== TargetMatrix.HOST)!;
    expect(
      CFileArguments.headers(
        { row: targetRow, toolchain: StandIns.toolchain("folders") },
        "c",
      ),
    ).toEqual(["-I", "/headers/folders"]);
    const hostRow = matrix
      .allRows()
      .find((row) => TargetMatrix.cellName(row) === TargetMatrix.HOST)!;
    const host = { row: hostRow, toolchain: matrix.hostToolchain() };
    expect(CFileArguments.headers(host, "c")).toEqual([
      "-I",
      "/headers/host-c",
    ]);
    expect(CFileArguments.headers(host, "c++")).toEqual([
      "-I",
      "/headers/host-cxx",
    ]);
  });

  it("gives the MISRA analysis the file's target", () => {
    const withHeader = StandIns.toolchain("part", true);
    expect(CFileArguments.forMisra(file("int x;\n"), withHeader)).toEqual(
      CFileArguments.target(withHeader),
    );
  });

  it("declares the atomic builtins for a file that calls them", () => {
    const calls = file("__atomic_load_n(&x, __ATOMIC_RELAXED);\n");
    expect(CFileArguments.forMisra(calls, PART)).toEqual([
      ...CFileArguments.target(PART),
      expect.stringMatching(/^--include=.*gnu-atomic-builtins\.h$/),
    ]);
  });

  describe.each([
    ["cortex-m7", "7", "__ARM_ARCH_7EM__"],
    ["cortex-m0", "6", "__ARM_ARCH_6M__"],
  ])("with the real compiler for %s", (name, version, architecture) => {
    const toolchain = matrix.toolchainFor(name) as IGccToolchain;
    const installed =
      spawnSync(`${toolchain.driverPrefix}gcc`, ["--version"]).status === 0;

    // #1811: `__arm__` and `__ARM_ARCH` were not defined, so the arm of the
    // generated code that is for ARM was not the one analyzed
    it.skipIf(!installed)("defines what that compiler defines", () => {
      const macros = CFileArguments.target(toolchain);
      expect(macros).toEqual(
        expect.arrayContaining([
          "-D__arm__=1",
          `-D__ARM_ARCH=${version}`,
          "-D__ARM_ARCH_PROFILE=77",
          `-D${architecture}=1`,
        ]),
      );
      expect(
        macros.some((macro) => macro.startsWith("-D__ARM_FEATURE_LDREX=")),
      ).toBe(
        matrix.catalogRows().find((row) => row.name === name)!.ldrex_strex,
      );
    });
  });
});
