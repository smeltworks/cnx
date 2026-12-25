/**
 * A process of the harness reads the target catalog once. Each read parses the
 * whole file, and the harness made one for every question: nine for a fixture
 * and mode, 26,000 in a full run.
 *
 * The reads are counted where they leave the process, so one that does not go
 * through the matrix counts as well.
 */

import {
  chmodSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { basename, delimiter, join } from "node:path";

import NodeFileSystem from "../../src/cnx/PARSE/1-Discover/NodeFileSystem";
import TargetMatrix from "../TargetMatrix";
import TestUtils from "../test-utils";
import HarnessRun from "./HarnessRun";

const MAIN = "u32 main() {\n    return 0;\n}\n";
const DESCRIBED = readFileSync(
  join(
    HarnessRun.REPO_ROOT,
    "tests/bugs/issue-1668-targets/inline-no-ldrex.test.cnx",
  ),
  "utf-8",
);

/** A fixture for each way to ask what a target is. */
const FIXTURES: Record<string, string> = {
  "described.test.cnx": `// test-c-only\n${DESCRIBED}`,
  "host.test.cnx": `// test-c-only\n#pragma target host\n${MAIN}`,
  "marked.test.cnx": `// test-c-only\n// test-target-xfail: cortex-m7 #1\n#pragma target teensy41\n${MAIN}`,
  "pinned.test.cnx": `// test-c-only\n#pragma target cortex-m7\n${MAIN}`,
};

/** Stands in for every compiler, and rejects the marked fixture alone. */
const COMPILER = `#!/bin/sh
case "$*" in
  *marked*) echo "marked.test.c:1:1: error: as its marker says" >&2; exit 1 ;;
esac
`;
const COMPILERS = ["", "arm-none-eabi-", "avr-"].flatMap((prefix) => [
  `${prefix}gcc`,
  `${prefix}g++`,
]);

/** Notes, in each process of a run, every read of the catalog. */
const NOTES_READS = `
import fs from "node:fs";
import { syncBuiltinESMExports } from "node:module";
const read = fs.readFileSync;
fs.readFileSync = (path, ...how) => {
  if (String(path).endsWith("targets.cnx")) {
    fs.appendFileSync("FOLDER/reads", process.pid + " " + process.argv[1] + "\\n");
  }
  return read(path, ...how);
};
syncBuiltinESMExports();
`;

describe("the target catalog", () => {
  let folder: string;

  beforeEach(() => {
    folder = mkdtempSync(join(tmpdir(), "cnx-catalog-reads-"));
    for (const [name, source] of Object.entries(FIXTURES)) {
      writeFileSync(join(folder, name), source);
    }
    for (const name of COMPILERS) {
      writeFileSync(join(folder, name), COMPILER);
      chmodSync(join(folder, name), 0o755);
    }
    writeFileSync(
      join(folder, "preload.mjs"),
      NOTES_READS.replaceAll("FOLDER", folder),
    );
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
    rmSync(folder, { recursive: true, force: true });
  });

  /** How often each process of the run that ran `script` read the catalog. */
  function readsBy(script: string): number[] {
    const reads = new Map<string, number>();
    const notes = readFileSync(join(folder, "reads"), "utf-8");
    for (const reader of notes.trimEnd().split("\n")) {
      if (basename(reader) !== script) continue;
      reads.set(reader, (reads.get(reader) ?? 0) + 1);
    }
    return [...reads.values()];
  }

  // Of two workers, one runs two of the four fixtures at least
  it.each([
    { jobs: 1, workers: [] },
    { jobs: 2, workers: [1] },
  ])(
    "is read once by each process of a run with --jobs $jobs",
    ({ jobs, workers }) => {
      const run = HarnessRun.of([folder, "--update", "--jobs", `${jobs}`], {
        ...HarnessRun.preloading(join(folder, "preload.mjs")),
        PATH: `${folder}${delimiter}${process.env.PATH}`,
      });

      expect(run.output).toMatch(/Passed:\s+4\n/);
      // Without a compiler no cell would exist, and all four would pass too
      expect(run.output).toContain("teensy41 1 xfail");
      expect(readsBy("test.ts")).toEqual([1]);
      expect(new Set(readsBy("test-worker.ts"))).toEqual(new Set(workers));
    },
    HarnessRun.TIME_LIMIT,
  );

  // The harness mirrors no other folder than this repository's tests/, so a
  // fixture elsewhere that runs under every target runs without it
  it(
    "is not read again for a fixture that runs under every target",
    async () => {
      const project = join(folder, "project");
      const fixture = join(project, "tests", "every-target.test.cnx");
      mkdirSync(join(project, "tests"), { recursive: true });
      writeFileSync(join(project, "package.json"), "{}\n");
      writeFileSync(fixture, `// test-c-only\n${MAIN}`);
      const matrix = new TargetMatrix(NodeFileSystem.instance);
      const targetMirrors = TargetMatrix.createMirrors(project);
      vi.stubEnv("PATH", `${folder}${delimiter}${process.env.PATH}`);
      const read = vi.spyOn(NodeFileSystem.instance, "readFile");
      try {
        const result = await TestUtils.runTest(
          fixture,
          true,
          { gcc: true, matrix },
          project,
          { targetMirrors },
        );

        expect(
          result.cells?.map(({ target, outcome }) => ({ target, outcome })),
        ).toEqual([
          { target: "host", outcome: "compiled" },
          { target: "cortex-m7", outcome: "compiled" },
          { target: "atmega328p", outcome: "compiled" },
        ]);
        const paths = read.mock.calls.map(([path]) => basename(path));
        expect(paths).not.toContain("targets.cnx");
      } finally {
        TargetMatrix.removeMirrors(targetMirrors);
      }
    },
    HarnessRun.TIME_LIMIT,
  );
});
