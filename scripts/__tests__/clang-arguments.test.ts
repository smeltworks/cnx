/**
 * Unit tests for ClangArguments: what makes clang read a file as the GCC of its
 * target does. A stand-in plays that GCC.
 */
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import TargetCatalogFile from "../../src/cli/TargetCatalogFile";
import NodeFileSystem from "../../src/cnx/PARSE/1-Discover/NodeFileSystem";
import TargetMatrix from "../TargetMatrix";
import ClangArguments from "../validate-c/ClangArguments";
import StandIns from "./StandIns";
import TargetToolchain from "../../src/cnx/utils/TargetToolchain";

const CATALOG = TargetCatalogFile.targets(NodeFileSystem.instance);

/** What the test runner's compile refuses, and clang only warns about. */
const ERRORS = [
  "-Werror=implicit-function-declaration",
  "-Werror=implicit-int",
  "-Werror=int-conversion",
  "-Werror=incompatible-pointer-types",
  "-Werror=incompatible-pointer-types-discards-qualifiers",
  "-Werror=incompatible-function-pointer-types",
  "-Werror=return-type",
  "-Werror=compare-distinct-pointer-types",
  "-Werror=pointer-integer-compare",
  "-Werror=pointer-type-mismatch",
  "-Werror=conditional-type-mismatch",
  "-Werror=pointer-to-int-cast",
  "-Werror=int-to-pointer-cast",
  "-Werror=constant-conversion",
  "-Werror=excess-initializers",
  "-Werror=extern-initializer",
  "-Werror=undefined-internal",
  "-Werror=macro-redefined",
  "-Wno-error=return-type-c-linkage",
];

describe("ClangArguments", () => {
  let dir: string;

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), "cnx-clang-arguments-"));
    // It names its folders after what it was asked
    StandIns.program(
      dir,
      "part-gcc",
      `asked=$(echo "$*" | tr ' ' '_')
{
  echo '#include "..." search starts here:'
  echo '#include <...> search starts here:'
  echo " /first/$asked"
  echo " /second"
  echo 'End of search list.'
} >&2`,
    );
    StandIns.program(dir, "broken-gcc", "exit 1");
    vi.stubEnv("PATH", `${dir}:${process.env.PATH}`);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    rmSync(dir, { recursive: true, force: true });
  });

  it.each([
    ["/a.test.c", ["-x", "c", "-std=c99", ...ERRORS]],
    ["/a.test.cpp", ["-x", "c++", "-std=c++14", ...ERRORS]],
  ])("reads %s for the host as clang does by itself", (path, expected) => {
    const compiler = {
      row: CATALOG.get(TargetMatrix.HOST)!,
      toolchain: TargetToolchain.BUILD_MACHINE,
    };
    expect(ClangArguments.of(StandIns.file(path, "any", { compiler }))).toEqual(
      expected,
    );
  });

  // clang's own headers come first, and what they include next is the target's
  it.each([
    ["/a.test.c", "c", "-std=c99"],
    ["/a.test.cpp", "c++", "-std=c++14"],
  ])(
    "reads %s for another target with that target's compiler and headers",
    (path, language, standard) => {
      const file = StandIns.file(path, "part");
      expect(ClangArguments.of(file)).toEqual([
        "-x",
        language,
        standard,
        ...ERRORS,
        `--target=${file.compiler.row.toolchain_triple}`,
        "-mcpu=part",
        "-fshort-enums",
        "-nostdlibinc",
        "-idirafter",
        `/first/-mcpu=part_-x_${language}_-E_-Wp,-v_-`,
        "-idirafter",
        "/second",
      ]);
    },
  );

  // arm-none-eabi-gcc makes uint32_t an unsigned long, and clang an unsigned
  // int: a file cnx wrote for the one does not compile as the other (ADR-029).
  // The same holds for a least and a fast type. clang keeps its own size_t
  // and wint_t, which it knows without the macro.
  it("gives clang the C type the target's compiler has for each <stdint.h> type a width names, in place of its own", () => {
    StandIns.program(
      dir,
      "typed-gcc",
      `case "$*" in
  *-dM*)
    echo '#define __UINT32_TYPE__ long unsigned int'
    echo '#define __INT8_TYPE__ signed char'
    echo '#define __SIZE_TYPE__ unsigned int'
    echo '#define __UINT_LEAST32_TYPE__ long unsigned int'
    echo '#define __INT_FAST8_TYPE__ int'
    echo '#define __WINT_TYPE__ unsigned int'
    echo '#define __INTMAX_TYPE__ long long int'
    echo '#define __INT32_MAX__ 0x7fffffffL'
    ;;
  *)
    {
      echo '#include <...> search starts here:'
      echo ' /headers'
      echo 'End of search list.'
    } >&2
    ;;
esac`,
    );

    const args = ClangArguments.of(StandIns.file("/a.test.c", "typed"));

    expect(args.slice(args.indexOf("/headers") + 1)).toEqual([
      "-U__INT_FAST8_TYPE__",
      "-D__INT_FAST8_TYPE__=int",
      "-U__INT8_TYPE__",
      "-D__INT8_TYPE__=signed char",
      "-U__UINT_LEAST32_TYPE__",
      "-D__UINT_LEAST32_TYPE__=long unsigned int",
      "-U__UINT32_TYPE__",
      "-D__UINT32_TYPE__=long unsigned int",
    ]);
  });

  // The two compilers can disagree on it, and the catalog says which is right
  it.each([
    [true, "-fshort-enums"],
    [false, "-fno-short-enums"],
  ])("with short_enums %s passes %s", (short_enums, flag) => {
    const file = StandIns.file("/a.test.c", "part");
    const row = { ...file.compiler.row, short_enums };
    expect(
      ClangArguments.of({ ...file, compiler: { ...file.compiler, row } }),
    ).toContain(flag);
  });

  it("adds ARM's header where the target has one", () => {
    const toolchain = StandIns.toolchain("part", true);
    const file = StandIns.file("/a.test.c", "part");
    const args = ClangArguments.of({
      ...file,
      compiler: { ...file.compiler, toolchain },
    });
    const cmsis = TargetMatrix.cmsisArguments(toolchain);
    expect(cmsis).not.toEqual([]);
    expect(args.slice(-cmsis.length)).toEqual(cmsis);
  });

  // With no folders, every file would fail on its first header instead
  it("stops when the compiler does not say where its headers are", () => {
    expect(() =>
      ClangArguments.of(StandIns.file("/a.test.c", "broken")),
    ).toThrow("broken-gcc -mcpu=broken does not say where its headers are");
  });
});
