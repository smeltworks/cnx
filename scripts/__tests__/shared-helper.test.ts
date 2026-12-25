/**
 * Two fixtures that share a helper have to write the same bytes for it, since
 * only one file survives on disk (#1544). A run with workers compared them and
 * a run with one job did not, so `--jobs 1` passed what CI fails.
 *
 * The helper's output depends on its includer for a legitimate reason: one of
 * the two hands its function to a C callback type, which takes a pointer where
 * a plain cnx function in C++ takes a reference.
 */

import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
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
    HarnessRun.TIME_LIMIT,
  );
});

/**
 * The scheduler never runs two fixtures at a time that write one helper. It
 * goes by the includes it can follow before anything runs, and the CLI has
 * more ways to find a file, such as a folder that a config names. A helper that
 * the scheduler does not know of is reported by the fixture that wrote it,
 * rather than by a wrong comparison now and then.
 */
describe("a helper that the scheduler does not know of", () => {
  let folder: string;

  beforeEach(() => {
    folder = mkdtempSync(join(tmpdir(), "cnx-unknown-helper-"));
    mkdirSync(join(folder, "elsewhere"));
    writeFileSync(join(folder, "elsewhere", "limits.cnx"), "u32 LIMIT <- 3;\n");
    writeFileSync(
      join(folder, "one.test.cnx"),
      "// test-c-only\n#include <limits.cnx>\n\nu32 main() {\n    return LIMIT - 3;\n}\n",
    );
    writeFileSync(
      join(folder, "cnx.config.json"),
      '{ "include": ["elsewhere"] }\n',
    );
  });

  afterEach(() => {
    rmSync(folder, { recursive: true, force: true });
  });

  it(
    "fails the fixture that writes it, and is named",
    () => {
      const run = HarnessRun.of([folder, "--transpile-only", "--update"]);

      expect(run.output).toContain(
        `This run wrote the output of ${join(folder, "elsewhere", "limits.cnx")}, a helper that TestUtils.helperClosure does not find.`,
      );
      expect(run.status).toBe(1);
    },
    HarnessRun.TIME_LIMIT,
  );
});
