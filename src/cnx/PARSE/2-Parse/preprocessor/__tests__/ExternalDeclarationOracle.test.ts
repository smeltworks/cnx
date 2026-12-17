/**
 * Unit tests for ExternalDeclarationOracle.
 *
 * cnx collects header symbols by preprocessing each header standalone, which
 * fails for include-order-dependent framework headers (e.g. FreeRTOS task.h's
 * `#ifndef INC_FREERTOS_H / #error`). The oracle recovers by preprocessing a
 * header set AS A TRANSLATION UNIT (in order, keeping `#line` directives), then
 * splitting the output back into per-file slices (for the caller to parse into
 * full symbols) plus the names of function-like macros (no declaration to parse).
 */
import { describe, it, expect } from "vitest";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import ExternalDeclarationOracle from "../ExternalDeclarationOracle";
import type IHeaderPreprocessor from "../types/IHeaderPreprocessor";
import testPreprocessor from "./testPreprocessor";

const currentDir = dirname(fileURLToPath(import.meta.url));
const FIXTURES = join(currentDir, "fixtures", "oracle");

function allContent(perFile: Map<string, string>): string {
  return [...perFile.values()].join("\n");
}

describe("ExternalDeclarationOracle", () => {
  it("recovers a declaration only valid after its predecessor header", async () => {
    const preprocessor = testPreprocessor();
    if (!preprocessor.isAvailable()) return; // no toolchain in this env

    const recovery = await ExternalDeclarationOracle.recover(
      ['"predecessor.h"', '"dependent.h"'],
      preprocessor,
      { includePaths: [FIXTURES] },
    );

    // dependent.h's #error passes only because predecessor.h ran first in the
    // TU; oracle_fn is emitted (by a predecessor-defined macro) into its slice.
    expect(recovery).not.toBeNull();
    expect(allContent(recovery!.perFileContent)).toContain("oracle_fn");
  });

  it("buckets each header's declarations under its own path", async () => {
    const preprocessor = testPreprocessor();
    if (!preprocessor.isAvailable()) return;

    const recovery = await ExternalDeclarationOracle.recover(
      ['"predecessor.h"', '"dependent.h"'],
      preprocessor,
      { includePaths: [FIXTURES] },
    );

    const dependentKey = [...recovery!.perFileContent.keys()].find((k) =>
      k.endsWith("dependent.h"),
    );
    expect(dependentKey).toBeDefined();
    expect(recovery!.perFileContent.get(dependentKey!)).toContain("oracle_fn");
  });

  it("collects function-like macro names consumed by a normal preprocess", async () => {
    const preprocessor = testPreprocessor();
    if (!preprocessor.isAvailable()) return;

    const recovery = await ExternalDeclarationOracle.recover(
      ['"predecessor.h"'],
      preprocessor,
      { includePaths: [FIXTURES] },
    );

    expect(recovery!.macroNames.has("ORACLE_TICKS")).toBe(true);
  });

  it("does not surface names that are not declared anywhere", async () => {
    const preprocessor = testPreprocessor();
    if (!preprocessor.isAvailable()) return;

    const recovery = await ExternalDeclarationOracle.recover(
      ['"predecessor.h"'],
      preprocessor,
      { includePaths: [FIXTURES] },
    );

    expect(allContent(recovery!.perFileContent)).not.toContain(
      "totally_undeclared_symbol",
    );
    expect(recovery!.macroNames.has("totally_undeclared_symbol")).toBe(false);
  });

  it("drops a header that cannot preprocess and keeps the rest", async () => {
    const preprocessor = testPreprocessor();
    if (!preprocessor.isAvailable()) return;

    const recovery = await ExternalDeclarationOracle.recover(
      // the middle include does not exist; it must be dropped, not fatal
      [
        '"predecessor.h"',
        "<this_header_does_not_exist_xyzzy.h>",
        '"dependent.h"',
      ],
      preprocessor,
      { includePaths: [FIXTURES] },
    );

    expect(allContent(recovery!.perFileContent)).toContain("oracle_fn");
    expect(recovery!.macroNames.has("ORACLE_TICKS")).toBe(true);
  });

  it("keeps searching after dropping more than half the includes", async () => {
    const preprocessor = testPreprocessor();
    if (!preprocessor.isAvailable()) return;

    // Three of five includes are individually unpreprocessable. Dropping them
    // one per iteration (>half) must not exhaust the loop before the two good
    // includes are tried together. Regression for the aliased loop bound that
    // re-read the shrinking directive count and bailed once >half were dropped.
    const recovery = await ExternalDeclarationOracle.recover(
      [
        "<cnx_no_such_header_a.h>",
        "<cnx_no_such_header_b.h>",
        "<cnx_no_such_header_c.h>",
        '"predecessor.h"',
        '"dependent.h"',
      ],
      preprocessor,
      { includePaths: [FIXTURES] },
    );

    expect(recovery).not.toBeNull();
    expect(allContent(recovery!.perFileContent)).toContain("oracle_fn");
  });

  it("returns null for no includes", async () => {
    const preprocessor = testPreprocessor();
    const recovery = await ExternalDeclarationOracle.recover(
      [],
      preprocessor,
      {},
    );
    expect(recovery).toBeNull();
  });

  it("returns null when no header can preprocess", async () => {
    const preprocessor = testPreprocessor();
    if (!preprocessor.isAvailable()) return;

    // The only include does not exist; after it is dropped nothing remains, so
    // the largest-working-TU search exhausts and recovery yields null.
    const recovery = await ExternalDeclarationOracle.recover(
      ["<cnx_no_such_header_xyzzy.h>"],
      preprocessor,
      { includePaths: [FIXTURES] },
    );
    expect(recovery).toBeNull();
  });
});

/**
 * avr-gcc 7.3 as observed: a marker returning to the unit names the line after
 * the include it closes, except after the last include with no line after it,
 * where it names that include's own line. `#include "x.h"` enters `/inc/x.h`.
 */
function avrGcc73(): IHeaderPreprocessor {
  return {
    isAvailable: () => true,
    compilerPath: () => "/usr/bin/avr-gcc",
    compilersFound: () => [],
    missingIncludes: () => Promise.reject(new Error("not used")),
    readUnit: () => Promise.reject(new Error("not used")),
    preprocess: () => Promise.reject(new Error("only a unit is preprocessed")),
    preprocessString: (content: string) => {
      const lines = content.split("\n").slice(0, -1);
      const out = ['# 1 "<stdin>"'];
      lines.forEach((line, i) => {
        const header = /^#include "(\w+)\.h"$/.exec(line);
        if (header === null) return;
        const returnsTo = i + 1 < lines.length ? i + 2 : i + 1;
        out.push(
          `# 1 "/inc/${header[1]}.h" 1`,
          `int ${header[1]};`,
          `# ${returnsTo} "<stdin>" 2`,
        );
      });
      return Promise.resolve({
        content: out.join("\n"),
        success: true,
        originalFile: "<stdin>",
      });
    },
  };
}

// #1844: each header the unit entered, by the include that entered it
describe("ExternalDeclarationOracle.recover, the include a header came through", () => {
  it("gives the last include's header to the last include", async () => {
    const recovery = await ExternalDeclarationOracle.recover(
      ['"first.h"', '"last.h"'],
      avrGcc73(),
      { includePaths: [] },
    );

    expect(recovery?.directiveOf.get("/inc/first.h")).toBe('"first.h"');
    expect(recovery?.directiveOf.get("/inc/last.h")).toBe('"last.h"');
  });

  it("gives a lone include's header to that include", async () => {
    const recovery = await ExternalDeclarationOracle.recover(
      ['"lone.h"'],
      avrGcc73(),
      { includePaths: [] },
    );

    expect(recovery?.directiveOf.get("/inc/lone.h")).toBe('"lone.h"');
  });
});

describe("ExternalDeclarationOracle.definesAndHeaders (#1881)", () => {
  const dump = [
    '# 0 "unit.c"',
    '# 0 "<built-in>"',
    "#define __GNUC__ 11",
    '# 0 "<command-line>"',
    "#define FROM_FLAG 1",
    '# 1 "/usr/include/stdc-predef.h" 1 3 4',
    "#define _STDC_PREDEF_H 1",
    '# 0 "<command-line>" 2',
    '# 1 "unit.c"',
    '# 1 "/p/board.h" 1',
    '# 1 "/p/pins.h" 1',
    "#define PIN 3",
    '# 2 "/p/board.h" 2',
    "#define LED 13",
    "#define GONE 1",
    "#undef GONE",
    '# 2 "unit.c" 2',
  ].join("\n");
  const read = ExternalDeclarationOracle.definesAndHeaders(dump);

  it("names every header entered, nested ones too, but not the unit", () => {
    expect([...read.headerFiles].sort()).toEqual([
      "/p/board.h",
      "/p/pins.h",
      "/usr/include/stdc-predef.h",
    ]);
  });

  it("lists every macro still defined at the end, as -dM would", () => {
    expect(read.dump.split("\n").map((line) => line.split(" ")[1])).toEqual([
      "__GNUC__",
      "FROM_FLAG",
      "_STDC_PREDEF_H",
      "PIN",
      "LED",
    ]);
  });
});

describe("ExternalDeclarationOracle.definesAndHeaders redefinitions (#2510 review)", () => {
  const read = ExternalDeclarationOracle.definesAndHeaders(
    [
      '# 1 "unit.c"',
      '# 1 "/p/slots.h" 1',
      "#define SLOTS 3",
      "#define SLOTS 8",
      "#define SAME 3",
      "#define SAME 3",
      "#define AGAIN 1",
      "#undef AGAIN",
      "#define AGAIN 2",
      '# 2 "unit.c" 2',
    ].join("\n"),
  );

  it("names a macro defined again to another body without #undef", () => {
    expect([...read.redefinedNames]).toEqual(["SLOTS"]);
  });

  it("keeps each macro's last body", () => {
    expect(read.dump.split("\n")).toEqual([
      "#define SLOTS 8",
      "#define SAME 3",
      "#define AGAIN 2",
    ]);
  });
});
