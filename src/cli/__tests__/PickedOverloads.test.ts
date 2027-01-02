/**
 * ADR-029, end to end: a name a C++ run's overloads share is one function
 * only by a type. C++ takes that type from the place the name lands in, and
 * from nothing where the name is an operand of `==` or `!=` or an arm of
 * `?:` ([over.over]), so the generated C++ casts the name there to the type
 * of what it is compared with, or of the place it lands in.
 *
 * `tests/adr-029/callback-overloads-picked*` compile and run the same shapes.
 */

import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

import Transpiler from "../Transpiler";
import NodeFileSystem from "../../cnx/PARSE/1-Discover/NodeFileSystem";

/** Overloads in a header with no C++ syntax, which cnx reads as C */
const PICK_H = `#ifndef PICK_H
#define PICK_H
#include <stdint.h>
uint64_t pick(void);
uint64_t pick(int which);
uint64_t one(void);
#endif
`;

const PROGRAM = `#include "pick.h"

u64 tickSource() {
    return 0;
}

struct Clock {
    tickSource ticks;
}
`;

const CAST = "static_cast<uint64_t (*)(void)>(pick)";

describe("a name a C++ run's overloads share", () => {
  let project: string;

  beforeEach(() => {
    project = mkdtempSync(join(tmpdir(), "cnx-picked-"));
  });

  afterEach(() => {
    rmSync(project, { recursive: true, force: true });
  });

  async function codeOf(body: string): Promise<string> {
    writeFileSync(join(project, "pick.h"), PICK_H);
    writeFileSync(join(project, "main.cnx"), PROGRAM + body);
    const result = await new Transpiler(
      {
        target: "host",
        input: join(project, "main.cnx"),
        outDir: project,
        noCache: true,
        cppRequired: true,
      },
      NodeFileSystem.instance,
    ).transpile({ kind: "files" });
    expect(result.errors).toEqual([]);
    return result.files[0].code;
  }

  it("is cast to the type of the place it is compared with, on either side", async () => {
    const code = await codeOf(`
bool same(Clock clock) {
    bool left <- (pick = clock.ticks);
    bool right <- (clock.ticks != global.pick);
    return left && right;
}
`);

    expect(code).toContain(`const bool left = (${CAST} == clock.ticks);`);
    expect(code).toContain(`const bool right = (clock.ticks != ${CAST});`);
  });

  it("is cast to the place's type in an arm of a ternary that lands there", async () => {
    const code = await codeOf(`
void land(mut Clock clock, bool early) {
    clock.ticks <- (early = true) ? pick : one;
}
`);

    expect(code).toContain(`clock.ticks = (early == true) ? ${CAST} : one;`);
  });

  it("brings the header of each type the cast spells into a file that names none", async () => {
    writeFileSync(
      join(project, "clock.cnx"),
      `u64 tickSource() {
    return 0;
}

struct Clock {
    tickSource ticks;
}
`,
    );
    writeFileSync(join(project, "pick.h"), PICK_H);
    writeFileSync(
      join(project, "main.cnx"),
      `#include "pick.h"
#include "clock.cnx"

void land(mut Clock clock, Clock other) {
    clock.ticks <- (other.ticks = pick) ? other.ticks : clock.ticks;
}
`,
    );
    const result = await new Transpiler(
      {
        target: "host",
        input: join(project, "main.cnx"),
        outDir: project,
        noCache: true,
        cppRequired: true,
      },
      NodeFileSystem.instance,
    ).transpile({ kind: "files" });
    expect(result.errors).toEqual([]);
    const code =
      result.files.find((file) => file.sourcePath.endsWith("main.cnx"))?.code ??
      "";

    expect(code).toContain(`(other.ticks == ${CAST})`);
    expect(code).toContain("#include <stdint.h>");
  });

  // NEGATIVE CONTROL -- C++ picks by the place a name lands in itself
  it("is written as it is where it lands in a place", async () => {
    const code = await codeOf(`
void land(mut Clock clock) {
    clock.ticks <- pick;
}
`);

    expect(code).toContain("clock.ticks = pick;");
    expect(code).not.toContain("static_cast");
  });
});
