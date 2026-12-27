/**
 * How one file of generated code is compiled by itself: in its own language,
 * to the standard of that language, and strictly when it is asked to.
 */

import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

import TargetToolchain from "../../src/cnx/utils/TargetToolchain";
import type IValidationResult from "../types/IValidationResult";
import type TTestMode from "../types/TTestMode";
import TranslationUnit from "../utils/TranslationUnit";

/**
 * The mode of a run decides which language its output is compiled as (#1557).
 *
 * In C mode the harness also looked into the text of a generated `.c`, and took
 * it for C++ when it found something like a cast, a template or a reference.
 * That guess was wrong both ways. The CLI is told `--no-cpp`, so whatever it
 * writes there has to be C, and a compile as C++ hid that it was not. And plain
 * C with `_tmp<N>` in a comment, or with `(a & b)`, was held to C++.
 */
describe("a C unit is compiled as C, whatever its text looks like", () => {
  let tempDir: string;

  beforeEach(() => {
    tempDir = mkdtempSync(join(tmpdir(), "cnx-c-mode-"));
  });

  afterEach(() => {
    rmSync(tempDir, { recursive: true, force: true });
  });

  const compile = (source: string, strict: boolean): IValidationResult => {
    const tuFile = join(tempDir, "unit.test.c");
    writeFileSync(tuFile, source);
    return TranslationUnit.compile(
      tuFile,
      tempDir,
      "c",
      TargetToolchain.BUILD_MACHINE,
      strict,
    );
  };

  it.each([true, false])(
    "fails when a header it includes is not C (strict: %s)",
    (strict) => {
      writeFileSync(
        join(tempDir, "level.h"),
        "static inline int level(void) { return static_cast<int>(3); }\n",
      );
      const result = compile(
        '#include "level.h"\nint main(void) { return level() - 3; }\n',
        strict,
      );
      expect(result.valid).toBe(false);
      expect(result.message).toContain("static_cast");
    },
  );

  it.each([
    ["a comment that reads like a template", "/* kept in _tmp<N> */\n", "1"],
    ["a bitwise and that reads like a reference", "", "(mask & bits)"],
  ])("passes plain C that C++ rejects, with %s", (_what, comment, value) => {
    // No C++: it converts no `void *` by itself
    const result = compile(
      `${comment}#include <stdlib.h>
int main(void) {
    int mask = 3;
    int bits = 5;
    int *cell = malloc(sizeof *cell);
    int wrong = cell == NULL || ${value} != 1 || mask > bits;
    free(cell);
    return wrong;
}
`,
      true,
    );
    expect(result).toEqual({ valid: true });
  });
});

/**
 * GCC by itself reads a later standard than the one that generated code is
 * written to, and its own extensions with it. A compile like that passes code
 * that a C99 or a C++14 compiler refuses.
 */
describe("a unit is compiled to the standard of its language", () => {
  let tempDir: string;

  beforeEach(() => {
    tempDir = mkdtempSync(join(tmpdir(), "cnx-standard-"));
  });

  afterEach(() => {
    rmSync(tempDir, { recursive: true, force: true });
  });

  const compile = (mode: TTestMode, source: string): IValidationResult => {
    const tuFile = join(tempDir, `unit.test.${mode}`);
    writeFileSync(tuFile, source);
    return TranslationUnit.compile(
      tuFile,
      tempDir,
      mode,
      TargetToolchain.BUILD_MACHINE,
      false,
    );
  };

  // The compiler's own macros say what it was told to read
  it.each([
    ["c", "__STDC_VERSION__ != 199901L"],
    ["cpp", "__cplusplus != 201402L"],
  ] as const)(
    "compiles a .%s file with it, and without extensions",
    (mode, differs) => {
      const result = compile(
        mode,
        `#if ${differs} || !defined(__STRICT_ANSI__)
#error "not the standard of the language"
#endif
int unit;
`,
      );
      expect(result).toEqual({ valid: true });
    },
  );

  // #1610: the flag for it goes to `g++` alone
  it("refuses C++ that writes a null pointer as 0", () => {
    const result = compile("cpp", "int *cell = 0;\n");
    expect(result.valid).toBe(false);
    expect(result.message).toContain("zero-as-null-pointer-constant");
  });
});

describe("a strict compile is in the language of the unit (#1557)", () => {
  let tempDir: string;

  beforeEach(() => {
    tempDir = mkdtempSync(join(tmpdir(), "cnx-1557-nw-"));
  });

  afterEach(() => {
    rmSync(tempDir, { recursive: true, force: true });
  });

  it("compiles a C++-only translation unit as C++ in cpp mode", () => {
    const tuFile = join(tempDir, "overload.test.cpp");
    writeFileSync(
      tuFile,
      "int twice(int value) { return value * 2; }\n" +
        "long twice(long value) { return value * 2L; }\n" +
        "int main(void) { return twice(1) == 2 ? 0 : 1; }\n",
    );

    const result: IValidationResult = TranslationUnit.compile(
      tuFile,
      dirname(tuFile),
      "cpp",
      TargetToolchain.BUILD_MACHINE,
      true,
    );

    expect(result.valid).toBe(true);
  });

  it("still reports a genuine C++ warning in cpp mode", () => {
    // Negative control: the check above must not pass by compiling nothing.
    //
    // It asserts the MESSAGE, not just `valid === false`. Before the fix this
    // compile failed for an unrelated reason -- `gcc` rejecting `-std=c99` for a
    // C++ file -- so a bare `valid === false` passed while nothing was being
    // warning-checked, which is the #1143 shape this issue is one more case of.
    //
    const tuFile = join(tempDir, "warns.test.cpp");
    writeFileSync(
      tuFile,
      "int helper(int used, int ignored) { return used; }\n" +
        "int main(void) { return helper(0, 1); }\n",
    );

    const result: IValidationResult = TranslationUnit.compile(
      tuFile,
      dirname(tuFile),
      "cpp",
      TargetToolchain.BUILD_MACHINE,
      true,
    );

    expect(result.valid).toBe(false);
    expect(result.message).toContain("unused parameter");
    // ...and for THIS reason alone. Before the fix `gcc` was handed the `.cpp`,
    // and `cc1plus` reported the rejected `-std=c99` alongside the real warning
    // -- so asserting only the warning passed while the language was still being
    // re-derived from the file's contents.
    expect(result.message).not.toContain("-std=c99");
  });
});

describe("a unit's own folder is searched for headers (#1553)", () => {
  let tempDir: string;

  beforeEach(() => {
    tempDir = mkdtempSync(join(tmpdir(), "cnx-1553-"));
  });

  afterEach(() => {
    rmSync(tempDir, { recursive: true, force: true });
  });

  it("finds a header beside the unit that is included in angle brackets", () => {
    writeFileSync(join(tempDir, "helper.h"), "int helperValue(void);\n");
    const tuFile = join(tempDir, "entry.c");
    writeFileSync(
      tuFile,
      "#include <helper.h>\n\nint entryValue(void) {\n    return helperValue();\n}\n",
    );

    const result = TranslationUnit.compile(
      tuFile,
      tempDir,
      "c",
      TargetToolchain.BUILD_MACHINE,
      true,
    );

    expect(result).toEqual({ valid: true });
  });
});

describe("a strict compile reports an unused local (#1791)", () => {
  let tempDir: string;

  beforeEach(() => {
    tempDir = mkdtempSync(join(tmpdir(), "cnx-1791-nw-"));
  });

  afterEach(() => {
    rmSync(tempDir, { recursive: true, force: true });
  });

  const compile = (strict: boolean): IValidationResult => {
    const tuFile = join(tempDir, "unused.test.c");
    writeFileSync(
      tuFile,
      "int main(void) {\n    const int width = 32;\n    return 0;\n}\n",
    );
    return TranslationUnit.compile(
      tuFile,
      dirname(tuFile),
      "c",
      TargetToolchain.BUILD_MACHINE,
      strict,
    );
  };

  it("fails a unit that declares a local it never reads", () => {
    const result = compile(true);

    expect(result.valid).toBe(false);
    expect(result.message).toContain("unused variable");
  });

  it("leaves the same unit valid when the compile is not strict", () => {
    expect(compile(false).valid).toBe(true);
  });
});
