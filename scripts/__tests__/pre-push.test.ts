/**
 * The pre-push hook takes no more of the machine than the gate does, since both
 * get their limits from scripts/check-limits.sh, and it says what blocked a push.
 *
 * Runs the real hook as husky does, `sh -e`, which is dash on Debian, Ubuntu
 * and the CI runners. The commands it calls are stubs that record how they were
 * started, so no check runs.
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
import { tmpdir } from "node:os";
import { delimiter, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..", "..");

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

  function shell(
    args: string[],
    jobs?: string,
  ): { status: number | null; output: string } {
    const env: NodeJS.ProcessEnv = {
      ...process.env,
      PATH: `${join(dir, "bin")}${delimiter}${process.env.PATH}`,
    };
    delete env.CNX_JOBS;
    if (jobs !== undefined) env.CNX_JOBS = jobs;
    const run = spawnSync("sh", ["-e", ...args], {
      cwd: repoRoot,
      encoding: "utf-8",
      env,
      timeout: 25_000,
    });
    return { status: run.status, output: `${run.stdout}${run.stderr}` };
  }

  const push = (jobs?: string) => shell([".husky/pre-push"], jobs);

  /** What the checks were started with, each distinct answer once. */
  function limitsSeen(): string[] {
    return [
      ...new Set(readFileSync(record, "utf-8").trim().split("\n")),
    ].sort();
  }

  it("runs its checks at low priority, on the default number of jobs", () => {
    // What the number is on which machine is check-limits.test.ts's subject.
    const decided = shell([
      "-c",
      '. ./scripts/check-limits.sh; limit_checks; echo "$CNX_JOBS"',
    ]).output.trim();
    expect(decided).toMatch(/^[1-9][0-9]*$/);
    push();
    expect(limitsSeen()).toEqual([`priority 19, jobs ${decided}`]);
  });

  it("runs its checks on the number CNX_JOBS names, when it is set", () => {
    // More than any default, so that the default cannot pass for it.
    push("4321");
    expect(limitsSeen()).toEqual(["priority 19, jobs 4321"]);
  });

  it("stops at the first check that fails, and says what blocked the push", () => {
    stubCommand(
      "npm",
      `#!/bin/sh\necho "npm $*" >>"${record}"\n[ "$*" != "run cspell:check" ] || { echo "a misspelling"; exit 1; }\n`,
    );
    const run = push();
    expect(run.status).toBe(1);
    expect(run.output).toContain("❌ Spelling check failed");
    expect(run.output).toContain("a misspelling");
    expect(run.output).toContain("❌ Push blocked: Spelling check failed");
    expect(readFileSync(record, "utf-8").trim().split("\n")).toEqual([
      "npm run prettier:check",
      "npm run cspell:check",
    ]);
  });

  it("blocks the push when a check left files changed", () => {
    stubCommand("git", "#!/bin/sh\necho ' M generated.c'\n");
    const run = push();
    expect(run.status).toBe(1);
    expect(run.output).toContain(" M generated.c");
    expect(run.output).toContain("❌ Push blocked: Uncommitted changes");
  });

  it("lets the push through when every check passes (control)", () => {
    const run = push();
    expect(run.output).toContain("All quality checks passed");
    expect(run.status).toBe(0);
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
