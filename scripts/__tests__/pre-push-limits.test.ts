/**
 * The pre-push hook takes no more of the machine than the gate does: both get
 * their limits from scripts/check-limits.sh.
 *
 * Runs the real hook as husky does, `sh -e`, which is dash on Debian, Ubuntu
 * and the CI runners. The commands it calls are stubs that record the limits
 * they were started with, so no check runs.
 */

import { spawnSync } from "node:child_process";
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { availableParallelism, tmpdir } from "node:os";
import { delimiter, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const halfTheCores = Math.max(1, Math.floor(availableParallelism() / 2));

describe("the pre-push hook", () => {
  let dir: string;
  let record: string;
  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), "cnx-pre-push-"));
    record = join(dir, "record");
    mkdirSync(join(dir, "bin"));
    const stub = `#!/bin/sh\necho "priority $(nice), jobs $CNX_JOBS" >>"${record}"\n`;
    for (const command of ["npm", "npx"]) stubCommand(command, stub);
    // The hook asks git only whether the tree is clean.
    stubCommand("git", "#!/bin/sh\n");
  });
  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  function stubCommand(name: string, script: string): void {
    writeFileSync(join(dir, "bin", name), script);
    chmodSync(join(dir, "bin", name), 0o755);
  }

  function push(jobs?: string): { status: number | null; output: string } {
    const env: NodeJS.ProcessEnv = {
      ...process.env,
      PATH: `${join(dir, "bin")}${delimiter}${process.env.PATH}`,
    };
    delete env.CNX_JOBS;
    if (jobs !== undefined) env.CNX_JOBS = jobs;
    const run = spawnSync("sh", ["-e", ".husky/pre-push"], {
      cwd: repoRoot,
      encoding: "utf-8",
      env,
      timeout: 25_000,
    });
    return { status: run.status, output: `${run.stdout}${run.stderr}` };
  }

  /** What the checks were started with, each distinct answer once. */
  function limitsSeen(): string[] {
    return [
      ...new Set(readFileSync(record, "utf-8").trim().split("\n")),
    ].sort();
  }

  it.each([
    { setting: undefined, jobs: halfTheCores, why: "half the cores" },
    { setting: "3", jobs: 3, why: "the number CNX_JOBS names" },
  ])("runs its checks at low priority, on $why", ({ setting, jobs }) => {
    push(setting);
    expect(limitsSeen()).toEqual([`priority 19, jobs ${jobs}`]);
  });

  it("stops before any check when it cannot read CNX_JOBS", () => {
    const run = push("many");
    expect(run.status).toBe(1);
    expect(run.output).toContain(
      "CNX_JOBS must be a positive whole number, not 'many'",
    );
    expect(existsSync(record)).toBe(false);
  });
});
