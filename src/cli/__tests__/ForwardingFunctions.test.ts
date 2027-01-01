/**
 * ADR-029, end to end: a function whose C type spells a number another way
 * than its place's is written into the place as a function of the place's
 * type, which calls it. Where one C names that function it is `static`
 * there: declared above each definition that names it and defined once.
 * Where several C files name it, it has one definition in the program, so
 * one address: its home defines it and the home's header declares it.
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

  /** Each file's header beside its C, by the source's name */
  async function outputsOf(files: Record<string, string>, entry: string) {
    const result = await transpiled(files, entry);
    expect(result.errors).toEqual([]);
    return (name: string): { code: string; header: string } => {
      const written = result.files.find(
        (file) => file.sourcePath === join(project, name),
      );
      return {
        code: written?.code ?? "",
        header: written?.headerCode ?? "",
      };
    };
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

  it("is static in the C that holds the value: a scope's home for a later part of it", async () => {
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

    // The home's C holds the part, and `hidden`, which no other C declares.
    // One C names each function, so each is `static` there.
    expect(countOf(codeOf("home.cnx"), hidden)).toBe(1);
    expect(countOf(codeOf("home.cnx"), DEFINITION)).toBe(1);
    // The part's own file holds none of its scope's blocks
    expect(codeOf("later.cnx")).not.toContain("cnx_forward_");
    // NEGATIVE CONTROL -- a file that names none defines none
    expect(codeOf("main.cnx")).not.toContain("cnx_forward_");
  });

  describe("named by more than one C of the run", () => {
    const SHARED_DEFINITION = `uint64_t ${FORWARDER}(void) {`;
    const SHARED_DECLARATION = `uint64_t ${FORWARDER}(void);`;
    const NOTE =
      "/* MISRA C:2012 Rule 8.4: declaration for the ADR-029 forwarding functions more than one file names (each has one definition, with external linkage, so that it has one address). */";

    const READER = (name: string, includes: string): string => `${includes}
u64 tickSource${name}() {
    return 0;
}

u64 read${name}() {
    tickSource${name} source <- wide_ticks;
    return source();
}
`;

    it("has one definition, in the first file the run reaches that names it, whose header declares it", async () => {
      const outputOf = await outputsOf(
        {
          "clock.h": CLOCK_H,
          "first.cnx": READER("First", `#include "clock.h"`),
          "main.cnx": READER(
            "Main",
            `#include "clock.h"\n#include "first.cnx"`,
          ),
        },
        "main.cnx",
      );
      const first = outputOf("first.cnx");
      const main = outputOf("main.cnx");

      // The run reaches a file after the files it includes: `first.cnx` is
      // the home, and `main.cnx`, which includes it, defines nothing
      expect(countOf(first.code, SHARED_DEFINITION)).toBe(1);
      expect(first.code).not.toContain("static inline");
      expect(first.code).not.toContain(SHARED_DECLARATION);
      expect(first.header).toContain(`${NOTE}\n${SHARED_DECLARATION}`);
      expect(first.header).toContain('#include "clock.h"');
      expect(main.code).toContain(`tickSourceMain_fp source = ${FORWARDER};`);
      expect(main.code).not.toContain(`${FORWARDER}(void)`);
      expect(main.header).not.toContain(FORWARDER);
      // It includes the home itself, so its C names the home's header once
      expect(countOf(main.code, '#include "first.h"')).toBe(1);
    });

    it("is static in a run of one source, which writes that source alone", async () => {
      // An editor's server asks for one file. Its run does not write the
      // file it includes, so one C names the function: its own
      const main = READER("Main", `#include "clock.h"\n#include "first.cnx"`);
      writeFileSync(join(project, "clock.h"), CLOCK_H);
      writeFileSync(
        join(project, "first.cnx"),
        READER("First", `#include "clock.h"`),
      );
      writeFileSync(join(project, "main.cnx"), main);

      const result = await new Transpiler(
        { target: "host", input: "", outDir: "", noCache: true },
        NodeFileSystem.instance,
      ).transpile({
        kind: "source",
        source: main,
        sourcePath: join(project, "main.cnx"),
      });

      expect(result.errors).toEqual([]);
      expect(result.files.map((file) => file.sourcePath)).toEqual([
        join(project, "main.cnx"),
      ]);
      const [written] = result.files;
      expect(countOf(written.code, DEFINITION)).toBe(1);
      expect(written.headerCode ?? "").not.toContain(FORWARDER);
    });

    it("is reached through the home's header by a file that does not include the home", async () => {
      const outputOf = await outputsOf(
        {
          "clock.h": CLOCK_H,
          "first.cnx": READER("First", `#include "clock.h"`),
          "second.cnx": READER("Second", `#include "clock.h"`),
          "third.cnx": `u64 readThird() {
    return 3;
}
`,
          "main.cnx": `#include "first.cnx"
#include "second.cnx"
#include "third.cnx"

u64 total() {
    return readFirst() + readSecond() + readThird();
}
`,
        },
        "main.cnx",
      );
      const second = outputOf("second.cnx");

      expect(countOf(outputOf("first.cnx").code, SHARED_DEFINITION)).toBe(1);
      expect(second.code).toContain('#include "first.h"');
      expect(second.code).not.toContain(`${FORWARDER}(void)`);
      // NEGATIVE CONTROL -- a file that names none includes no home for it:
      // one that does not include the home, and one that includes it itself
      expect(outputOf("third.cnx").code).not.toContain('#include "first.h"');
      expect(countOf(outputOf("main.cnx").code, '#include "first.h"')).toBe(1);
      expect(outputOf("main.cnx").code).not.toContain(FORWARDER);
    });

    it("stays static where a scope's home holds every value that names it", async () => {
      // Two source files name it, and one C holds both: the home's
      const outputOf = await outputsOf(
        {
          "clock.h": CLOCK_H,
          "home.cnx": `#include "clock.h"

scope Watch {
    public u64 tickSource() {
        return 0;
    }

    public u64 viaHome() {
        tickSource source <- wide_ticks;
        return source();
    }
}
`,
          "later.cnx": `#include "home.cnx"
#include "clock.h"

scope Watch {
    public u64 viaLater() {
        tickSource source <- wide_ticks;
        return source();
    }
}
`,
          "main.cnx": `#include "home.cnx"
#include "later.cnx"

u64 total() {
    return Watch.viaHome() + Watch.viaLater();
}
`,
        },
        "main.cnx",
      );

      expect(countOf(outputOf("home.cnx").code, DEFINITION)).toBe(1);
      expect(outputOf("home.cnx").header).not.toContain(FORWARDER);
    });

    it("is defined by a scope's home where a later part and another file name it", async () => {
      const outputOf = await outputsOf(
        {
          "clock.h": CLOCK_H,
          "home.cnx": `#include "clock.h"

scope Watch {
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
        return source();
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
    return Watch.viaLater() + fromFile();
}
`,
        },
        "main.cnx",
      );

      // The part's value is held by the home's C, which the run reaches
      // first; the part's own file names the same function from `fromFile`
      expect(countOf(outputOf("home.cnx").code, SHARED_DEFINITION)).toBe(1);
      expect(outputOf("home.cnx").header).toContain(SHARED_DECLARATION);
      expect(outputOf("later.cnx").code).not.toContain(`${FORWARDER}(void)`);
      expect(outputOf("later.cnx").code).toContain(
        `Watch__tickSource_fp source = ${FORWARDER};`,
      );
    });

    it("declares each in its home's header under one note, in name order", async () => {
      const reader = (name: string, includes: string): string => `${includes}
u64 tickSource${name}() {
    return 0;
}

u64 read${name}() {
    tickSource${name} later <- later_ticks;
    tickSource${name} early <- early_ticks;
    return later() + early();
}
`;
      const outputOf = await outputsOf(
        {
          "pair.h": `#ifndef PAIR_H
#define PAIR_H
unsigned long long later_ticks(void);
unsigned long long early_ticks(void);
#endif
`,
          "first.cnx": reader("First", `#include "pair.h"`),
          "main.cnx": reader("Main", `#include "pair.h"\n#include "first.cnx"`),
        },
        "main.cnx",
      );

      // Named later first, declared early first
      expect(outputOf("first.cnx").header).toContain(
        [
          NOTE,
          "uint64_t cnx_forward_early_ticks_as_unsigned_long(void);",
          "uint64_t cnx_forward_later_ticks_as_unsigned_long(void);",
        ].join("\n"),
      );
      expect(countOf(outputOf("first.cnx").header, NOTE)).toBe(1);
    });

    it("leaves what only its definition spells to the C that defines it", async () => {
      // The definition casts to `uint64_t`, which its prototype does not
      // name: `<stdint.h>` is for the home's C, not for the C that names it
      const outputOf = await outputsOf(
        {
          "sink.h": `#ifndef SINK_H
#define SINK_H
typedef void (*long_sink_t)(unsigned long long ticks);
void on_long(long_sink_t sink);
#endif
`,
          "first.cnx": `#include "sink.h"

void taken(u64 ticks) {}

void attachFirst() {
    on_long(taken);
}
`,
          "main.cnx": `#include "sink.h"
#include "first.cnx"

void attachMain() {
    on_long(taken);
}
`,
        },
        "main.cnx",
      );
      const shared = "cnx_forward_taken_as_unsigned_long_long";

      expect(outputOf("first.cnx").code).toContain(
        `void ${shared}(unsigned long long cnx_parameter_1) {\n    taken((uint64_t)cnx_parameter_1);`,
      );
      expect(outputOf("first.cnx").code).toContain("#include <stdint.h>");
      expect(outputOf("main.cnx").code).toContain(`on_long(${shared});`);
      expect(outputOf("main.cnx").code).not.toContain("#include <stdint.h>");
    });
  });
});
