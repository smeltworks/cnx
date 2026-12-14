/**
 * #2745: a hand-written header that includes a header the run writes. The run
 * decides what that header holds, so a header that includes it reads the same
 * whether the run's outputs are absent, current, or left by an earlier run
 * that wrote something else there -- not "fails until the first run has
 * written it, then reads whatever it last wrote".
 */
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import Transpiler from "../Transpiler";
import Preprocessor from "../../cnx/PARSE/2-Parse/preprocessor/Preprocessor";
import type ITranspilerResult from "../types/ITranspilerResult";
import NodeFileSystem from "../../cnx/PARSE/1-Discover/NodeFileSystem";

/**
 * Each test transpiles a whole run up to three times with no cache, which
 * takes past vitest's 5s default on a loaded runner, as `SourceRunAnchor`'s
 * runs do
 */
const RUNS_TIMEOUT_MS = 30_000;

/** A cnx file whose header the run writes as `lib.h` */
const LIB_CNX = `scope Lib {
    public u32 limit() {
        return 7;
    }
}
`;

/** A hand-written header that includes it */
const HAND_H = `#ifndef HAND_H
#define HAND_H
#include "lib.h"
#define HAND_COUNT 3
int hand_value(void);
#endif
`;

// Each target's own compiler reads the text 1.2 hands it, line markers and all
describe.each(["host", "cortex-m7", "atmega328p"])(
  "a header that includes one the run writes, read for %s (#2745)",
  (target) => {
    let dir: string;
    /** The text of every compile the runs made, and what each that failed said */
    let handed: string[];
    let failed: string[];

    beforeEach(() => {
      dir = mkdtempSync(join(tmpdir(), "cnx-written-"));
      handed = [];
      failed = [];
      // A compile that fails is read again without the compiler, which can
      // agree with a good read; so the runs' compiles are asserted themselves
      const original = Preprocessor.prototype.preprocessString;
      vi.spyOn(Preprocessor.prototype, "preprocessString").mockImplementation(
        async function (this: Preprocessor, content, filename, options) {
          handed.push(content);
          const result = await original.call(this, content, filename, options);
          if (!result.success) {
            failed.push(result.diagnostics ?? result.error ?? filename);
          }
          return result;
        },
      );
    });

    afterEach(() => {
      vi.restoreAllMocks();
      rmSync(dir, { recursive: true, force: true });
    });

    /** `files` written beside each other, `app.cnx` among them */
    function project(files: Record<string, string>): void {
      for (const [name, text] of Object.entries(files)) {
        mkdirSync(dirname(join(dir, name)), { recursive: true });
        writeFileSync(join(dir, name), text);
      }
    }

    async function run(): Promise<ITranspilerResult> {
      return new Transpiler(
        {
          input: join(dir, "app.cnx"),
          includeDirs: [dir],
          outDir: dir,
          target,
          noCache: true,
        },
        NodeFileSystem.instance,
      ).transpile({ kind: "files" });
    }

    /** What a run gave: whether it succeeded, its errors, and what it wrote */
    function outcome(result: ITranspilerResult): unknown {
      return {
        success: result.success,
        errors: result.errors.map((error) => error.message),
        files: result.files.map((file) => [
          file.sourcePath,
          file.code,
          file.headerCode,
        ]),
      };
    }

    /**
     * The project's runs with no `lib.h` there, with the one the run wrote,
     * and with one an earlier run left that this one does not write
     */
    async function threeRuns(): Promise<unknown[]> {
      const cold = outcome(await run());
      const warm = outcome(await run());
      writeFileSync(join(dir, "lib.h"), '#error "an earlier run\'s lib.h"\n');
      const stale = outcome(await run());
      return [cold, warm, stale];
    }

    it(
      "reads a header that includes it alike, whatever is there",
      async () => {
        project({
          "lib.cnx": LIB_CNX,
          "hand.h": HAND_H,
          "app.cnx": `#include "lib.cnx"
#include "hand.h"

i32 total() {
    i32 value <- hand_value();
    return value;
}
`,
        });

        const [cold, warm, stale] = await threeRuns();

        expect(cold).toMatchObject({ success: true, errors: [] });
        expect(warm).toEqual(cold);
        expect(stale).toEqual(cold);
        expect(failed).toEqual([]);
      },
      RUNS_TIMEOUT_MS,
    );

    it(
      "reads one that reaches it through other headers alike",
      async () => {
        project({
          "lib.cnx": LIB_CNX,
          "hand.h": HAND_H,
          // top.h's compile meets it twice, and a second read fails it
          "outer.h": `#pragma once
#ifdef OUTER_READ
#error "outer.h read twice"
#endif
#define OUTER_READ
#include "hand.h"
int outer_value(void);
`,
          "mid.h": `#ifndef MID_H
#define MID_H
#include "outer.h"
int mid_value(void);
#endif
`,
          "top.h": `#ifndef TOP_H
#define TOP_H
#include "outer.h"
#include "mid.h"
int top_value(void);
#endif
`,
          "app.cnx": `#include "lib.cnx"
#include "top.h"

i32 total() {
    i32 value <- top_value();
    i32 other <- outer_value();
    i32 last <- hand_value();
    return value + other + last;
}
`,
        });

        const [cold, warm, stale] = await threeRuns();

        expect(cold).toMatchObject({ success: true, errors: [] });
        expect(warm).toEqual(cold);
        expect(stale).toEqual(cold);
        expect(failed).toEqual([]);
      },
      RUNS_TIMEOUT_MS,
    );

    it(
      "finds a header beside it that only its own directory holds",
      async () => {
        // vendor/ is on no search path: only hand.h's own directory finds
        // types.h, so hand.h's text, read where its file is not, names it whole
        project({
          "lib.cnx": LIB_CNX,
          "vendor/hand.h": `#ifndef HAND_H
#define HAND_H
#include "lib.h"
#include "types.h"
HAND_RESULT hand_value(void);
#endif
`,
          "vendor/types.h": "#define HAND_RESULT int\n",
          "app.cnx": `#include "lib.cnx"
#include "vendor/hand.h"

i32 total() {
    i32 value <- hand_value();
    return value;
}
`,
        });

        const [cold, warm, stale] = await threeRuns();

        expect(cold).toMatchObject({ success: true, errors: [] });
        expect(warm).toEqual(cold);
        expect(stale).toEqual(cold);
        expect(failed).toEqual([]);
      },
      RUNS_TIMEOUT_MS,
    );

    it(
      "hands every compile that includes such a header its text",
      async () => {
        // <stdio.h> is on no search path the run knows, so 1.2 also reads the
        // unit whole: every compile of the unit includes hand.h where 1.1
        // resolved it -- the unit read whole, each file's own, and its macro dump
        project({
          "lib.cnx": LIB_CNX,
          "hand.h": HAND_H,
          "app.cnx": `#include "lib.cnx"
#include "hand.h"
#include <stdio.h>

i32 total() {
    i32 value <- hand_value();
    return value;
}
`,
        });

        const result = await run();

        expect(outcome(result)).toMatchObject({ success: true, errors: [] });
        expect(handed.filter((text) => text.includes("<stdio.h>"))).not.toEqual(
          [],
        );
        expect(
          handed.filter((text) => text.includes('#include "hand.h"')),
        ).toEqual([]);
        expect(failed).toEqual([]);
      },
      RUNS_TIMEOUT_MS,
    );

    it(
      "warns of a condition that reads a macro the header defines",
      async () => {
        project({
          "lib.cnx": LIB_CNX,
          "hand.h": `#ifndef HAND_H
#define HAND_H
#include "lib.h"
#ifdef CNX_LIB_H
int hand_value(void);
#endif
#endif
`,
          "app.cnx": `#include "lib.cnx"
#include "hand.h"

i32 total() {
    return 1;
}
`,
        });
        const warning = `${join(dir, "hand.h")}:4: #ifdef reads CNX_LIB_H, which ${join(dir, "lib.h")} defines. That header is written by this run, so cnx reads ${join(dir, "hand.h")} without it, as if CNX_LIB_H were not defined`;

        const cold = await run();
        const warm = await run();

        expect(cold.warnings).toContain(warning);
        expect(warm.warnings).toContain(warning);
      },
      RUNS_TIMEOUT_MS,
    );

    it(
      "reads a header that needs its macros first alike",
      async () => {
        // needs.h reads alone only after hand.h's macros, which 1.2 gives it as
        // -imacros of hand.h: a compile that must not open lib.h either
        project({
          "lib.cnx": LIB_CNX,
          "hand.h": HAND_H,
          "needs.h": `#ifndef HAND_COUNT
#error "include hand.h first"
#endif
int needs_value(void);
`,
          "app.cnx": `#include "lib.cnx"
#include "hand.h"
#include "needs.h"

i32 total() {
    i32 value <- needs_value();
    return value;
}
`,
        });

        const [cold, warm, stale] = await threeRuns();

        expect(cold).toMatchObject({ success: true, errors: [] });
        expect(warm).toEqual(cold);
        expect(stale).toEqual(cold);
        // needs.h read alone fails, which is how 1.2 learns to read it again
        // after hand.h's macros (#1844); no other compile may
        expect(
          failed.filter(
            (text) => !text.includes('#error "include hand.h first"'),
          ),
        ).toEqual([]);
      },
      RUNS_TIMEOUT_MS,
    );
  },
);

/**
 * The corpus's own: each of these fixtures has a hand-written header that
 * includes the header its run writes. The harness only runs them with that
 * header committed beside its source, so here they run as a fresh checkout
 * would, then again, then with a header no run of theirs wrote.
 */
describe.each([
  {
    fixture: "tests/regression/issue-332-cnx-struct-pointer.test.cnx",
    sources: [
      "tests/include/issue-332-cnx-types.cnx",
      "tests/include/issue-332-c-header-types.h",
      "tests/include/issue-332-external-processor.hpp",
    ],
    written: "tests/include/issue-332-cnx-types.hpp",
    cpp: true,
  },
  {
    fixture:
      "tests/regression/issue-328-false-symbol-conflict/issue-328-false-symbol-conflict.test.cnx",
    sources: [
      "tests/regression/issue-328-false-symbol-conflict/SomeModule.hpp",
      "tests/regression/issue-328-false-symbol-conflict/Display/AppData.cnx",
    ],
    written:
      "tests/regression/issue-328-false-symbol-conflict/Display/AppData.hpp",
    cpp: true,
  },
  {
    fixture:
      "tests/bugs/issue-1178-unresolvable-c-callee/unresolvable-c-callee.test.cnx",
    sources: ["tests/bugs/issue-1178-unresolvable-c-callee/c_sink.h"],
    written:
      "tests/bugs/issue-1178-unresolvable-c-callee/unresolvable-c-callee.test.h",
    cpp: false,
  },
])("$fixture, run fresh, again, and over a stale header", (corpus) => {
  let dir: string;

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), "cnx-corpus-"));
    for (const name of [corpus.fixture, ...corpus.sources]) {
      mkdirSync(dirname(join(dir, name)), { recursive: true });
      copyFileSync(join(process.cwd(), name), join(dir, name));
    }
  });

  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  async function run(): Promise<ITranspilerResult> {
    return new Transpiler(
      {
        input: join(dir, corpus.fixture),
        includeDirs: [join(dir, "tests/include")],
        // As the CLI runs it: each file's output beside it
        outDir: dirname(join(dir, corpus.fixture)),
        target: "host",
        cppRequired: corpus.cpp,
        noCache: true,
      },
      NodeFileSystem.instance,
    ).transpile({ kind: "files" });
  }

  /** The fixture's own output, as the harness compares it */
  async function generated(): Promise<string | undefined> {
    const result = await run();
    expect(result.errors).toEqual([]);
    return result.files.find(
      (file) => file.sourcePath === join(dir, corpus.fixture),
    )?.code;
  }

  it(
    "generates its snapshot each time",
    async () => {
      const snapshot = readFileSync(
        corpus.fixture.replace(
          /\.test\.cnx$/,
          corpus.cpp ? ".expected.cpp" : ".expected.c",
        ),
        "utf-8",
      );

      const fresh = await generated();
      const again = await generated();
      writeFileSync(join(dir, corpus.written), '#error "a stale header"\n');
      const stale = await generated();

      expect(fresh).toBe(snapshot);
      expect(again).toBe(snapshot);
      expect(stale).toBe(snapshot);
    },
    RUNS_TIMEOUT_MS,
  );
});

/**
 * #2745: a cnx file's own include of a header the run writes, in another
 * directory (`--header-out`). The compiler finds that header first along the
 * search path, so the run reads it there whether or not a file is there yet:
 * not, before the first run, a same-named header later on the path.
 */
describe("a cnx file's include of a header the run writes (#2745)", () => {
  let dir: string;

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), "cnx-written-own-"));
    for (const [name, text] of Object.entries({
      "lib/lib.cnx": "u32 twice(u32 v) {\n    return v + v;\n}\n",
      "lib/other.cnx": "u32 thrice(u32 v) {\n    return v + v + v;\n}\n",
      // Later on the search path than the header the run writes
      "vendor/lib.h": `#ifndef VENDOR_LIB_H
#define VENDOR_LIB_H
unsigned char vendor_only(void);
#endif
`,
    })) {
      mkdirSync(dirname(join(dir, name)), { recursive: true });
      writeFileSync(join(dir, name), text);
    }
  });

  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  /** `app` as `src/app.cnx`, run with its headers written to `include/` */
  async function run(app: string): Promise<ITranspilerResult> {
    mkdirSync(join(dir, "src"), { recursive: true });
    writeFileSync(join(dir, "src/app.cnx"), app);
    return new Transpiler(
      {
        input: join(dir, "src/app.cnx"),
        includeDirs: [join(dir, "include"), join(dir, "vendor")],
        outDir: join(dir, "src"),
        headerOutDir: join(dir, "include"),
        target: "host",
        noCache: true,
      },
      NodeFileSystem.instance,
    ).transpile({ kind: "files" });
  }

  /** What a run gave, and what it warned */
  function outcome(result: ITranspilerResult): unknown {
    return {
      success: result.success,
      errors: result.errors.map((error) => error.message),
      warnings: result.warnings,
      files: result.files.map((file) => [file.code, file.headerCode]),
    };
  }

  it(
    "reads the header the run writes there, before and after it is written",
    async () => {
      const app = `#include "../lib/lib.cnx"
#include <lib.h>
#include "../include/lib.h"

u8 extra() {
    u8 value <- vendor_only();
    return value;
}
`;
      const cold = await run(app);
      const warm = await run(app);

      // The compiler reads include/lib.h, which declares no vendor_only
      expect(cold.success).toBe(false);
      expect(cold.errors.map((error) => error.message).join("\n")).toMatch(
        /E0422.*vendor_only/,
      );
      expect(
        cold.warnings.filter((text) => text.includes("not found")),
      ).toEqual([]);
      expect(outcome(warm)).toEqual(outcome(cold));
    },
    RUNS_TIMEOUT_MS,
  );

  it(
    "reads it so through the compiler too",
    async () => {
      // <stdint.h> is found along no search path, so the run's headers are
      // read through the target's compiler, which is handed the includes
      const app = `#include "../lib/lib.cnx"
#include <stdint.h>
#include <lib.h>

u8 extra() {
    u8 value <- vendor_only();
    return value;
}
`;
      const cold = await run(app);
      const warm = await run(app);

      expect(cold.success).toBe(false);
      expect(cold.errors.map((error) => error.message).join("\n")).toMatch(
        /E0422.*vendor_only/,
      );
      expect(outcome(warm)).toEqual(outcome(cold));
    },
    RUNS_TIMEOUT_MS,
  );

  it(
    "control: with no header of that name written, the vendor one is read",
    async () => {
      const app = `#include "../lib/other.cnx"
#include <lib.h>

u8 extra() {
    u8 value <- vendor_only();
    return value;
}
`;
      const cold = await run(app);
      const warm = await run(app);

      expect(cold).toMatchObject({ success: true, errors: [] });
      expect(outcome(warm)).toEqual(outcome(cold));
    },
    RUNS_TIMEOUT_MS,
  );
});
