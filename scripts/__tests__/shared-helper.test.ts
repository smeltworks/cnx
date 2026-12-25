/**
 * Two fixtures that share a helper have to write the same bytes for it, since
 * only one file survives on disk (#1544). A run with workers compared them and
 * a run with one job did not, so `--jobs 1` passed what CI fails.
 *
 * The helper's output depends on its includer for a legitimate reason: one of
 * the two hands its function to a C callback type, which takes a pointer where
 * a plain cnx function in C++ takes a reference.
 */

import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import HarnessRun from "./HarnessRun";

const FILES: Record<string, string> = {
  "reading.h": `#ifndef READING_H
#define READING_H
#include <stdint.h>
typedef struct Reading { uint16_t value; } Reading;
typedef void (*ReadingHandler)(const Reading *);
void register_handler(ReadingHandler handler);
#endif
`,
  "handlers.cnx": `#include "reading.h"

mut u16 witness <- 0;

void onReading(Reading reading) {
    witness <- reading.value;
}
`,
  "plain.test.cnx": `// test-cpp-only
#include "handlers.cnx"

u32 main() {
    witness <- 0;
    return 0;
}
`,
  "wired.test.cnx": `// test-cpp-only
#include "handlers.cnx"
#include "reading.h"

u32 main() {
    register_handler(onReading);
    return 0;
}
`,
};

describe("two fixtures that write one helper differently", () => {
  let folder: string;

  beforeEach(() => {
    folder = mkdtempSync(join(tmpdir(), "cnx-shared-helper-"));
    for (const [name, source] of Object.entries(FILES)) {
      writeFileSync(join(folder, name), source);
    }
  });

  afterEach(() => {
    rmSync(folder, { recursive: true, force: true });
  });

  it.each(["1", "2"])(
    "fail a run with --jobs %s",
    (jobs) => {
      const run = HarnessRun.of([
        folder,
        "--transpile-only",
        "--update",
        "--jobs",
        jobs,
      ]);

      expect(run.output).toContain(
        "Dependency disagreement: handlers.hpp is generated differently by " +
          "two fixtures that share it -- plain.test.cnx and wired.test.cnx.",
      );
      expect(run.output).toMatch(/Passed:\s+1\n/);
      expect(run.output).toMatch(/Failed:\s+1\n/);
      expect(run.status).toBe(1);
    },
    300_000,
  );
});
