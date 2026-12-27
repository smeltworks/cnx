/** Without a compiler the harness checks nothing, and it says what is wrong. */

import {
  chmodSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import HarnessRun from "./HarnessRun";

describe("a run whose gcc does not answer", () => {
  let folder: string;

  beforeEach(() => {
    folder = mkdtempSync(join(tmpdir(), "cnx-no-compiler-"));
    mkdirSync(join(folder, "bin"));
    writeFileSync(
      join(folder, "one.test.cnx"),
      "u32 main() {\n    return 0;\n}\n",
    );
  });

  afterEach(() => {
    rmSync(folder, { recursive: true, force: true });
  });

  it.each([
    { gcc: "is not there", script: null, reason: "spawnSync gcc ENOENT" },
    {
      gcc: "is stopped",
      script: "#!/bin/sh\nkill -KILL $$\n",
      reason: "stopped by SIGKILL",
    },
    {
      gcc: "cannot start its parts",
      script: "#!/bin/sh\necho 'no cc1' >&2; exit 4\n",
      reason: "ended with exit status 4\nno cc1",
    },
  ])("fails and says that gcc $gcc", ({ script, reason }) => {
    const gcc = join(folder, "bin", "gcc");
    if (script !== null) {
      writeFileSync(gcc, script);
      chmodSync(gcc, 0o755);
    }

    const run = HarnessRun.of([folder], { PATH: join(folder, "bin") });

    expect(run.output).toContain(
      `Error: gcc is required for C compilation validation: ${reason}\n`,
    );
    expect(run.status).toBe(1);
  });
});
