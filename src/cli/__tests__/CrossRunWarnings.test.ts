/**
 * #1662: `Transpiler.warnings` is a run-scoped fact that `_initializeRun` did
 * not reset. (So was the #985 recovery latch, until #1844 made recovery 1.1's,
 * a fact of each run's graph.)
 *
 * `warnings` is built in the CONSTRUCTOR and pushed to per run, so on one
 * transpiler three runs over the same source reported 1, then 2, then 3 copies
 * of the same missing-header warning. `ServeCommand` holds a
 * `private static transpiler`, so every result it returns carried every earlier
 * request's warnings.
 *
 * The warning it counts is the include graph's cycle warning, from two
 * headers that include each other. It used to be a missing header's, which
 * 1.1 no longer reports: whether a header exists is the target compiler's to
 * say (E0972).
 *
 * Found by the #1657 review, which reproduced it on BASE as well as HEAD -- it
 * predates #1452. It is fixed here rather than left filed because #1452 rewrote
 * that teardown as hand-listed `.clear()` calls and already dropped two fields
 * doing it; a third missing field in the same method is the same defect, not a
 * neighboring one.
 */
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, it, expect } from "vitest";
import Transpiler from "../Transpiler";
import NodeFileSystem from "../../cnx/PARSE/1-Discover/NodeFileSystem";

let directory = "";
let SOURCE = "";

beforeAll(() => {
  directory = mkdtempSync(join(tmpdir(), "cnx-cross-run-warnings-"));
  writeFileSync(join(directory, "a.h"), '#pragma once\n#include "b.h"\n');
  writeFileSync(join(directory, "b.h"), '#pragma once\n#include "a.h"\n');
  SOURCE = `#include "${join(directory, "a.h")}"

i32 main() {
    return 0;
}`;
});

afterAll(() => {
  rmSync(directory, { recursive: true, force: true });
});

describe("run-scoped warnings (#1662)", () => {
  it("reports each run's own warnings, not every earlier run's too", async () => {
    const transpiler = new Transpiler(
      { input: "", outDir: "", noCache: true },
      NodeFileSystem.instance,
    );
    const run = async () =>
      (await transpiler.transpile({ kind: "source", source: SOURCE })).warnings
        .length;

    expect([await run(), await run(), await run()]).toEqual([
      await freshCount(),
      await freshCount(),
      await freshCount(),
    ]);
  });

  it("gives the same count on a fresh transpiler, so the case above is retention", async () => {
    // NEGATIVE CONTROL. Without it, a change that silenced the warning entirely
    // would satisfy the assertion above with [0, 0, 0].
    expect(await freshCount()).toBeGreaterThan(0);
  });
});

/** The warning count a transpiler that has never run anything else reports. */
async function freshCount(): Promise<number> {
  const result = await new Transpiler(
    { input: "", outDir: "", noCache: true },
    NodeFileSystem.instance,
  ).transpile({
    kind: "source",
    source: SOURCE,
  });
  return result.warnings.length;
}
