/**
 * Unit tests for IncludeClosure: each way the files cppcheck reads can change
 * must change the digest, and text that does not say what is read has none.
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import IncludeClosure from "../validate-c/IncludeClosure";

describe("IncludeClosure", () => {
  let dir: string;
  let source: string;
  let args: string[];

  function write(name: string, text: string): string {
    const path = join(dir, name);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, text, "utf-8");
    return path;
  }

  function digest(): string | undefined {
    return IncludeClosure.of(source, args)?.digest;
  }

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), "cnx-include-closure-"));
    source = write("src/a.test.c", '#include "direct.h"\nint a;\n');
    write("src/direct.h", "#include <deep.h>\n");
    write("late/deep.h", "typedef int deep;\n");
    write("forced.h", "int forced(void);\n");
    args = [
      "--quiet",
      "-I",
      join(dir, "early"),
      "-I",
      join(dir, "late"),
      `--include=${join(dir, "forced.h")}`,
    ];
  });

  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  it("holds the file, what it reaches, and what the arguments force in", () => {
    expect(IncludeClosure.of(source, args)?.files).toEqual(
      new Set(
        ["src/a.test.c", "forced.h", "src/direct.h", "late/deep.h"].map(
          (name) => join(dir, name),
        ),
      ),
    );
  });

  it("is the same when nothing it reaches has changed", () => {
    const before = digest();
    write("src/unrelated.h", "int unrelated;\n");
    expect(digest()).toBe(before);
  });

  it.each([
    ["the file", "src/a.test.c", '#include "direct.h"\nint b;\n'],
    ["a header it includes", "src/direct.h", "#include <deep.h>\nint d;\n"],
    ["a header that header includes", "late/deep.h", "typedef long deep;\n"],
    ["a header the arguments force in", "forced.h", "int other(void);\n"],
    ["a header found earlier in the search", "early/deep.h", "\n"],
    ["a header beside the file that includes it", "src/deep.h", "\n"],
  ])("changes with %s", (_what, name, text) => {
    const before = digest();
    expect(before).toBeDefined();
    write(name, text);
    expect(digest()).not.toBe(before);
  });

  it("holds every header of a name, whichever of them is read", () => {
    const beside = write("src/deep.h", "\n");
    const files = IncludeClosure.of(source, args)?.files;
    expect(files?.has(beside)).toBe(true);
    expect(files?.has(join(dir, "late/deep.h"))).toBe(true);
  });

  it("changes when a header goes away", () => {
    const before = digest();
    rmSync(join(dir, "late/deep.h"));
    expect(digest()).not.toBe(before);
  });

  it.each([
    ["under an #if", '#if 0\n#include "extra.h"\n#endif\n'],
    ["with blanks", '  #  include   "extra.h"\n'],
    ["with a comment inside", '#/* a */include /* b */ "extra.h"\n'],
    ["split over lines", '#\\\ninclude "extra.h"\n'],
    ["with the # spelled %:", '%:include "extra.h"\n'],
    ["with the # spelled ??=", '??=include "extra.h"\n'],
    ["as #include_next", "#include_next <extra.h>\n"],
  ])("follows an #include %s", (_what, text) => {
    write("src/a.test.c", text);
    const extra = write("src/extra.h", "\n");
    expect(IncludeClosure.of(source, args)?.files.has(extra)).toBe(true);
  });

  it("ignores an #include in a comment, as glibc's limits.h writes", () => {
    write(
      "src/glibc.h",
      "/*\n" +
        "   #include's protect themselves, and in GCC 2 we may #include_next through\n" +
        "   multiple copies of this file before we get to GCC's.  */\n" +
        "#include <deep.h>\n",
    );
    write("src/a.test.c", '#include "glibc.h"\n');
    const closure = IncludeClosure.of(source, args);
    expect(closure).not.toBeNull();
    expect(closure?.files.has(join(dir, "late/deep.h"))).toBe(true);
  });

  it.each([
    ["a line comment", "// #include <fake.h>\n#include <deep.h>\n"],
    ["a block comment", "/* #include <fake.h> */\n#include <deep.h>\n"],
    [
      "a __has_include in a comment",
      "/* __has_include */\n#include <deep.h>\n",
    ],
    [
      "a string literal before the include",
      'const char *s = "/*";\n#include <deep.h>\n',
    ],
    [
      "a #include after code on the same line",
      'const char *s = "#include <fake.h>";\n#include <deep.h>\n',
    ],
  ])("ignores %s and still follows the real include", (_what, text) => {
    write("src/a.test.c", text);
    const closure = IncludeClosure.of(source, args);
    expect(closure).not.toBeNull();
    expect(closure?.files.has(join(dir, "late/deep.h"))).toBe(true);
    expect(closure?.files.has(join(dir, "src/fake.h"))).toBe(false);
  });

  it("keeps a header literal that contains comment markers", () => {
    write("src/a//b.h", "int slash;\n");
    write("src/a.test.c", '#include "a//b.h"\n');
    const closure = IncludeClosure.of(source, args);
    expect(closure).not.toBeNull();
    expect(closure?.files.has(join(dir, "src/a//b.h"))).toBe(true);
  });

  it("changes when a header beneath the glibc comment changes", () => {
    write(
      "src/glibc.h",
      "/*\n   #include's protect themselves */\n#include <deep.h>\n",
    );
    write("src/a.test.c", '#include "glibc.h"\n');
    const before = IncludeClosure.of(source, args);
    expect(before).not.toBeNull();
    write("late/deep.h", "typedef long deep;\n");
    expect(IncludeClosure.of(source, args)?.digest).not.toBe(before?.digest);
  });

  it("follows headers that include each other", () => {
    write("src/direct.h", '#include "a.test.c"\n');
    expect(digest()).toBeDefined();
  });

  it.each([
    ["an #include of a macro", "#include CONFIG_HEADER\n"],
    ["a __has_include", "#if __has_include(<x.h>)\n#endif\n"],
    ["an #include of a directory", '#include "."\n'],
  ])("is null for %s", (_what, text) => {
    write("late/deep.h", text);
    expect(IncludeClosure.of(source, args)).toBeNull();
  });
});
