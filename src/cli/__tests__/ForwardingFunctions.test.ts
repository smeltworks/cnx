/**
 * ADR-029, end to end: a function whose C type spells a number another way
 * than its place's is written into the place as a function of the place's
 * type, which calls it. The C declares that function above each definition
 * that names it and defines it once, in the C that holds the value.
 *
 * The host's compiler makes `uint64_t` an `unsigned long`, so `unsigned long
 * long` is the same number under another C type. `tests/adr-029/
 * callback-same-number-*` compile and run the same shapes.
 */

import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

import Transpiler from "../Transpiler";
import NodeFileSystem from "../../cnx/PARSE/1-Discover/NodeFileSystem";

const CLOCK_H = `#ifndef CLOCK_H
#define CLOCK_H
#include <stdint.h>
unsigned long long wide_ticks(void);
typedef void (*wide_sink_t)(unsigned long long ticks, uint8_t level);
void on_wide(wide_sink_t sink);
typedef unsigned long long (*wide_source_t)(void);
unsigned long long call_wide(wide_source_t source);
#endif
`;

const FORWARDER = "cnx_forward_wide_ticks_as_unsigned_long";
const DECLARATION = `static inline uint64_t ${FORWARDER}(void);`;
const DEFINITION = `static inline uint64_t ${FORWARDER}(void) {`;

/** How many times `code` holds `text` */
const countOf = (code: string, text: string): number =>
  code.split(text).length - 1;

describe("a function whose C type spells a number another way than its place's", () => {
  let project: string;

  beforeEach(() => {
    project = mkdtempSync(join(tmpdir(), "cnx-forwarding-"));
  });

  afterEach(() => {
    rmSync(project, { recursive: true, force: true });
  });

  async function transpiled(files: Record<string, string>, entry: string) {
    for (const [name, text] of Object.entries(files)) {
      writeFileSync(join(project, name), text);
    }
    return new Transpiler(
      {
        target: "host",
        input: join(project, entry),
        outDir: project,
        noCache: true,
      },
      NodeFileSystem.instance,
    ).transpile({ kind: "files" });
  }

  async function sourcesOf(files: Record<string, string>, entry: string) {
    const result = await transpiled(files, entry);
    expect(result.errors).toEqual([]);
    return (name: string): string =>
      result.files.find((file) => file.sourcePath === join(project, name))
        ?.code ?? "";
  }

  it("is declared above each definition that names it, and defined once under them all", async () => {
    const code = (
      await sourcesOf(
        {
          "clock.h": CLOCK_H,
          "main.cnx": `#include "clock.h"

u64 tickSource() {
    return 0;
}

struct Clock {
    tickSource ticks;
}

mut Clock wallClock <- { ticks: wide_ticks };

scope Watch {
    tickSource source <- wide_ticks;

    public u64 read() {
        tickSource first <- wide_ticks;
        wallClock.ticks <- wide_ticks;
        return first();
    }
}

u64 direct() {
    return wide_ticks();
}
`,
        },
        "main.cnx",
      )
    )("main.cnx");

    // The global, the scope's variable and the scope's function each name it
    expect(countOf(code, DECLARATION)).toBe(3);
    expect(countOf(code, DEFINITION)).toBe(1);
    expect(code).toContain(`Clock wallClock = { .ticks = ${FORWARDER} };`);
    expect(code).toContain(`wallClock.ticks = ${FORWARDER};`);
    expect(code.trimEnd().split("\n").slice(-3)).toEqual([
      DEFINITION,
      "    return (uint64_t)wide_ticks();",
      "}",
    ]);
    // NEGATIVE CONTROL -- a call of the function is a call of it
    expect(code).toContain("    return wide_ticks();");
  });

  it("passes each parameter on where a cnx function lands in a C typedef, cast where C tells its type apart", async () => {
    const code = (
      await sourcesOf(
        {
          "clock.h": CLOCK_H,
          "main.cnx": `#include "clock.h"

void heard(u64 ticks, u8 level) {}

void listen() {
    on_wide(heard);
}
`,
        },
        "main.cnx",
      )
    )("main.cnx");

    expect(code).toContain(
      "static inline void cnx_forward_heard_as_unsigned_long_long_and_unsigned_char(unsigned long long cnx_parameter_1, uint8_t cnx_parameter_2) {\n    heard((uint64_t)cnx_parameter_1, cnx_parameter_2);\n}",
    );
    expect(code).toContain(
      "    on_wide(cnx_forward_heard_as_unsigned_long_long_and_unsigned_char);",
    );
  });

  it("leaves a function whose `mut` a C typedef contradicts to that rule's one E0879 (ADR-071)", async () => {
    const result = await transpiled(
      {
        "move.h": `#ifndef MOVE_H
#define MOVE_H
typedef struct point { long long x; } Point;
typedef void (*move_fn)(const Point *where);
void on_move(move_fn handler);
#endif
`,
        "main.cnx": `#include "move.h"

void moves(mut Point where) {
    where.x <- 1;
}

void listen() {
    on_move(moves);
}
`,
      },
      "main.cnx",
    );

    expect(result.errors.map((error) => error.message)).toEqual([
      "error[E0879]: Function 'moves' signature does not match callback type 'move_fn': parameter 'where' is `mut`, and the type's pointer is const",
    ]);
  });

  it("is defined by the C that holds the value: a scope's home for a later part of it", async () => {
    const codeOf = await sourcesOf(
      {
        "clock.h": CLOCK_H,
        "home.cnx": `#include "clock.h"

scope Watch {
    private u64 hidden() {
        return 40;
    }

    public u64 tickSource() {
        return 0;
    }
}
`,
        "later.cnx": `#include "home.cnx"
#include "clock.h"

scope Watch {
    public u64 viaLater() {
        tickSource source <- wide_ticks;
        u64 read <- source();
        u64 fromHidden <- global.call_wide(hidden);
        return read + fromHidden;
    }
}

u64 fromFile() {
    Watch.tickSource source <- wide_ticks;
    return source();
}
`,
        "main.cnx": `#include "home.cnx"
#include "later.cnx"

u64 total() {
    return Watch.viaLater();
}
`,
      },
      "main.cnx",
    );
    const hidden =
      "static inline unsigned long long cnx_forward_Watch__hidden_as_unsigned_long_long(void) {";

    // The home's C holds the part, and `hidden`, which no other C declares
    expect(countOf(codeOf("home.cnx"), hidden)).toBe(1);
    expect(countOf(codeOf("home.cnx"), DEFINITION)).toBe(1);
    // The part's own file defines only what its own function names
    expect(codeOf("later.cnx")).not.toContain("Watch__hidden");
    expect(countOf(codeOf("later.cnx"), DEFINITION)).toBe(1);
    // NEGATIVE CONTROL -- a file that names none defines none
    expect(codeOf("main.cnx")).not.toContain("cnx_forward_");
  });
});
