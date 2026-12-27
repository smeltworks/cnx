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

  // Their warnings read comments and indentation, which ccache does not compare,
  // or may do so: the last two are not known to
  it.each([
    "-Wall",
    "-Wextra",
    "-Wimplicit-fallthrough",
    "-Wimplicit-fallthrough=5",
    "-Wmisleading-indentation",
    "-Wcomment",
    "-Wshadow",
    "-Wof-a-later-gcc",
  ])("takes no result that ccache kept with %s", (option) => {
    expect(sees("CCACHE_DISABLE", "1", [option])).toBe(true);
  });

  it.each(["-Werror", "-Wno-main", "-Wzero-as-null-pointer-constant", "-O3"])(
    "lets ccache keep the result of a compile with %s",
    (option) => {
      expect(sees("CCACHE_DISABLE", "", [option])).toBe(true);
    },
  );

  // The scripts read what it says, and the fixtures quote it
  it.each(["LC_ALL", "LANG", "LC_MESSAGES"])(
    "has the compiler speak English to a developer whose %s is another language",
    (variable) => {
      vi.stubEnv(variable, "de_DE.UTF-8");
      expect(sees("LC_ALL", "C")).toBe(true);
    },
  );
});
