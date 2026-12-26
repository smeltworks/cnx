/**
 * Unit tests for CompileCheck: what a compiler has against a file, asked so
 * that neither the developer's settings nor a result that ccache kept from an
 * earlier compile can give the answer.
 *
 * A shell script stands in for the compiler.
 */

import { chmodSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import CompileCheck from "../utils/CompileCheck";

describe("CompileCheck", () => {
  let folder: string;

  beforeEach(() => {
    folder = mkdtempSync(join(tmpdir(), "cnx-compile-check-"));
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    rmSync(folder, { recursive: true, force: true });
  });

  /** What a compiler that runs `script` has against a file */
  function problems(script: string, args: readonly string[] = []): string[] {
    const compiler = join(folder, "gcc");
    writeFileSync(compiler, `#!/bin/sh\n${script}\n`);
    chmodSync(compiler, 0o755);
    return CompileCheck.problems(compiler, [...args, "unit.c"]);
  }

  /** Whether the compiler sees `variable` with `value` */
  function sees(
    variable: string,
    value: string,
    args?: readonly string[],
  ): boolean {
    return problems(`[ "$${variable}" = "${value}" ]`, args).length === 0;
  }

  it("has nothing to say of a file that the compiler accepts", () => {
    expect(problems("echo note >&2; exit 0")).toEqual([]);
  });

  it("gives what the compiler says of a file that it refuses", () => {
    expect(problems('echo "$1:1:1: error: no such type" >&2; exit 1')).toEqual([
      "unit.c:1:1: error: no such type",
    ]);
  });

  it("gives the first of them when the compiler says a lot", () => {
    const line = "unit.c:1:1: error: no such type";
    expect(problems(`yes "${line}" | head -c 2097152 >&2; exit 1`)).toEqual(
      Array.from({ length: 5 }, () => line),
    );
  });

  it("takes no compile that was stopped for a good one", () => {
    expect(problems("kill -KILL $$")).toEqual(["stopped by SIGKILL"]);
  });

  it.each(["CPATH", "C_INCLUDE_PATH", "CPLUS_INCLUDE_PATH"])(
    "searches no folder that the developer's %s names",
    (variable) => {
      vi.stubEnv(variable, "/of/the/developer");
      expect(sees(variable, "")).toBe(true);
    },
  );

  // In that mode a kept result hides a new header that breaks the file, if the
  // header comes before one that the earlier compile read
  it("turns ccache's direct mode off", () => {
    expect(sees("CCACHE_NODIRECT", "1")).toBe(true);
  });

  // Their warnings read comments and indentation, which ccache does not compare
  it.each(["-Wall", "-Wextra"])(
    "takes no result that ccache kept with %s",
    (option) => {
      expect(sees("CCACHE_DISABLE", "1", [option])).toBe(true);
    },
  );

  it("lets ccache keep the result of any other", () => {
    expect(sees("CCACHE_DISABLE", "", ["-Werror"])).toBe(true);
  });
});
