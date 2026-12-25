/**
 * How many jobs the gate and the pre-push hook allow when CNX_JOBS is unset: one
 * per physical core, and never more than the process may run on.
 *
 * Each machine is described the way Linux describes one. Both shells that source
 * the file are asked: husky's `sh -e`, which is dash on Debian and Ubuntu, and
 * the gate's bash.
 */

import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..", "..");

interface IMachine {
  machine: string;
  /** What each logical CPU's `thread_siblings_list` says; none off Linux. */
  siblings: string[];
  /** Which CPUs `/proc/self/status` allows the process; all of them if unset. */
  allowed?: string;
  /** What `sysctl -n hw.physicalcpu` prints, where it answers. */
  sysctl?: string;
  /** How many CPUs the process may use, as JobLimit counts them. */
  available: number;
  jobs: number;
}

const MACHINES: IMachine[] = [
  {
    machine: "one thread per core",
    siblings: ["0", "1", "2", "3"],
    available: 4,
    jobs: 4,
  },
  {
    machine: "two threads per core",
    siblings: ["0,4", "1,5", "2,6", "3,7", "0,4", "1,5", "2,6", "3,7"],
    available: 8,
    jobs: 4,
  },
  {
    machine: "two threads on some cores and one on others",
    siblings: ["0-1", "0-1", "2-3", "2-3", "4", "5"],
    available: 6,
    jobs: 4,
  },
  {
    machine: "a process pinned to both threads of one core",
    siblings: ["0,4", "1,5", "2,6", "3,7", "0,4", "1,5", "2,6", "3,7"],
    allowed: "0,4",
    available: 2,
    jobs: 1,
  },
  {
    machine: "a process pinned to both threads of three cores",
    siblings: ["0,4", "1,5", "2,6", "3,7", "0,4", "1,5", "2,6", "3,7"],
    allowed: "1-3,5-7",
    available: 6,
    jobs: 3,
  },
  {
    machine: "a process pinned to fewer CPUs than there are cores",
    siblings: ["0", "1", "2", "3", "4", "5", "6", "7"],
    allowed: "0-1,7",
    available: 3,
    jobs: 3,
  },
  {
    machine: "a process that is allowed CPUs the machine does not have",
    siblings: ["0-1", "0-1", "2-3", "2-3"],
    allowed: "0-127",
    available: 4,
    jobs: 2,
  },
  {
    machine: "a process that may use less than the cores it runs on",
    siblings: ["0", "1", "2", "3"],
    available: 2,
    jobs: 2,
  },
  {
    machine: "macOS",
    siblings: [],
    sysctl: "6",
    available: 8,
    jobs: 6,
  },
  {
    machine: "a system that does not say",
    siblings: [],
    available: 6,
    jobs: 3,
  },
  {
    machine: "a system that does not say, with one CPU",
    siblings: [],
    available: 1,
    jobs: 1,
  },
];

describe.each([
  { shell: "sh", options: ["-e"] },
  { shell: "bash", options: [] },
])("the default number of jobs, in $shell", ({ shell, options }) => {
  let dir: string;
  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), "cnx-check-limits-"));
  });
  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  it.each(MACHINES)(
    "is $jobs for $machine",
    ({ siblings, allowed, sysctl, available, jobs }) => {
      for (const [cpu, list] of siblings.entries()) {
        const topology = join(dir, `cpu${cpu}`, "topology");
        mkdirSync(topology, { recursive: true });
        writeFileSync(join(topology, "thread_siblings_list"), `${list}\n`);
      }
      const status = join(dir, "status");
      if (siblings.length > 0) {
        const cpus = allowed ?? `0-${siblings.length - 1}`;
        writeFileSync(
          status,
          `Name:\tsh\nCpus_allowed:\tff\nCpus_allowed_list:\t${cpus}\n`,
        );
      }
      const answer = sysctl === undefined ? "return 1" : `echo ${sysctl}`;
      const script = `
        . ./scripts/check-limits.sh
        cpu_topology="${dir}"
        process_status="${status}"
        job_limit() { echo ${available}; }
        sysctl() { ${answer}; }
        unset CNX_JOBS
        limit_checks
        echo "jobs: $CNX_JOBS"`;
      const run = spawnSync(shell, [...options, "-c", script], {
        cwd: repoRoot,
        encoding: "utf-8",
        timeout: 25_000,
      });
      expect(run.stdout).toBe(`jobs: ${jobs}\n`);
    },
  );
});
