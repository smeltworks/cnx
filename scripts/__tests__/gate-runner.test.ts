/**
 * The gate's runner, driven with stub checks.
 *
 * What it must not get wrong is silent when it does: a failure not counted, a
 * check never run, two checks overlapping that write the same files, or a
 * process left behind. Each is a test here.
 */

import { spawn } from "node:child_process";
import {
  existsSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import ToolProcess from "../utils/ToolProcess";
import ScriptRun from "./ScriptRun";

let dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "cnx-gate-runner-"));
});
afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

/** A gate over stub checks, writing its logs under `dir`. */
function gateScript(checks: string, option = ""): string {
  // `stub` records its start and its end, so a test can read what overlapped.
  return `
    source scripts/gate-runner.sh
    stub() {
      echo "start $1" >>"${dir}/events"; sleep "$2"
      echo "output of $1"; echo "end $1" >>"${dir}/events"; return "$3"
    }
    gate_begin ${option}
    ${checks}
    gate_finish`;
}

function environment(jobs: string | undefined): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = { ...process.env, TMPDIR: dir };
  delete env.CNX_JOBS;
  if (jobs !== undefined) env.CNX_JOBS = jobs;
  return env;
}

function runGate(
  checks: string,
  jobs?: string,
  option?: string,
): { status: number | null; output: string } {
  return ScriptRun.of("bash", ["-c", gateScript(checks, option)], {
    env: environment(jobs),
  });
}

function events(): string[] {
  return readFileSync(join(dir, "events"), "utf-8").trim().split("\n");
}

/** The most checks that were running at one moment. */
function mostAtOnce(): number {
  let running = 0;
  let most = 0;
  for (const event of events()) {
    running += event.startsWith("start") ? 1 : -1;
    most = Math.max(most, running);
  }
  return most;
}

function logDirectories(): string[] {
  return readdirSync(dir).filter((name) => name.startsWith("tmp."));
}

const SIX_CHECKS = ["a", "b", "c", "d", "e", "f"]
  .map((name) => `run_check "J" "${name}" stub ${name} 0.5 0`)
  .join("\n");

describe("the gate's runner", () => {
  it("passes when every check passes, and leaves no logs", () => {
    const run = runGate(`side_by_side "group"\n${SIX_CHECKS}`, "3");
    expect(run.output).toContain("All 6 checks passed.");
    expect(run.status).toBe(0);
    expect(logDirectories()).toEqual([]);
  });

  it("runs CNX_JOBS checks side by side, and never more", () => {
    // Each check waits until three have started, so a loaded machine cannot
    // make this fail: only a runner that never starts the third can.
    const waiting = `
      together() {
        echo "start $1" >>"${dir}/events"
        for _ in $(seq 100); do
          [ "$(grep -c start "${dir}/events")" -ge 3 ] && break; sleep 0.1
        done
        sleep 0.5; echo "end $1" >>"${dir}/events"
      }`;
    runGate(
      `${waiting}\nside_by_side "group"\n${SIX_CHECKS.replaceAll("stub", "together")}`,
      "3",
    );
    expect(mostAtOnce()).toBe(3);
  });

  it("runs a check that needs the tree to itself with nothing beside it", () => {
    runGate(
      `side_by_side "group"
       run_check "J" "before" stub before 0.6 0
       one_at_a_time "group"
       run_check "J" "alone" stub alone 0.3 0
       run_check "J" "alone too" stub alone-too 0.3 0
       side_by_side "group"
       run_check "J" "after" stub after 0 0`,
      "4",
    );
    expect(events()).toEqual(
      ["before", "alone", "alone-too", "after"].flatMap((name) => [
        `start ${name}`,
        `end ${name}`,
      ]),
    );
  });

  it("reports every failure from either group, and still runs the rest", () => {
    const run = runGate(
      `side_by_side "group"
       run_check "Lint Job" "pooled" stub pooled 0 1
       run_check "J" "neighbor" stub neighbor 0.3 0
       one_at_a_time "group"
       run_check "Build Job" "exclusive" stub exclusive 0 2
       run_check "J" "last" stub last 0 0`,
      "2",
    );
    expect(run.status).toBe(1);
    expect(run.output).toContain("2 failed, 2 passed:");
    expect(run.output).toMatch(/pooled .*\(CI job: Lint Job\)/);
    expect(run.output).toMatch(/exclusive .*\(CI job: Build Job\)/);
    expect(events()).toContain("end last");
  });

  it("ends at the first failure when asked, and stops what still runs", () => {
    const run = runGate(
      `side_by_side "group"
       run_check "J" "long" bash -c 'sleep 20; echo "end long" >>"${dir}/events"'
       run_check "J" "broken" stub broken 0.3 1
       run_check "J" "waiting" stub waiting 0 0
       one_at_a_time "group"
       run_check "J" "last" stub last 0 0`,
      "2",
      "--stop-at-first-failure",
    );
    expect(run.status).toBe(1);
    expect(run.output).toContain("1 failed, 0 passed:");
    expect(run.output).toContain("output of broken");
    expect(events()).toEqual(["start broken", "end broken"]);
  });

  it("passes when nothing fails, though asked to end at the first failure", () => {
    const run = runGate(
      `side_by_side "group"\n${SIX_CHECKS}`,
      "3",
      "--stop-at-first-failure",
    );
    expect(run.output).toContain("All 6 checks passed.");
    expect(run.status).toBe(0);
  });

  it("refuses an option it does not have, before running anything", () => {
    const run = runGate(SIX_CHECKS, "3", "--stop-at-first-failures");
    expect(run.output).toContain("The gate has one option");
    expect(run.status).toBe(1);
    expect(existsSync(join(dir, "events"))).toBe(false);
  });

  it("keeps a failing check's whole log and says where it is (#1617)", () => {
    const run = runGate(
      `side_by_side "group"\nrun_check "J" "long" bash -c 'seq 1 50; exit 1'`,
    );
    const log = /full output: (\S+)/.exec(run.output)?.[1] ?? "";
    expect(existsSync(log)).toBe(true);
    expect(readFileSync(log, "utf-8").trim().split("\n")).toHaveLength(50);
  });

  it("keeps apart two checks whose names give one file name", () => {
    const run = runGate(
      `one_at_a_time "group"
       run_check "J" "a:b" stub first 0 0
       run_check "J" "a-b" stub second 0.3 1`,
    );
    expect(run.output).toContain("1 failed, 1 passed:");
    expect(run.output).toContain("output of second");
  });

  it("prints a group's last results before the next group's heading", () => {
    const run = runGate(
      `side_by_side "first"
       run_check "J" "slow" stub slow 0.5 0
       one_at_a_time "second"
       run_check "J" "next" stub next 0 0`,
      "2",
    );
    expect(run.output).toMatch(/first[^]*slow[^]*pass[^]*second[^]*next/);
  });

  it("counts a check that ends without reporting a status as a failure", () => {
    // What a killed check looks like to the runner. No signal is sent here: a
    // test that kills "its parent" kills whatever that turns out to be when
    // the runner is wrong, and that has been the user's login session.
    const run = runGate(
      `vanish() { exit 0; }
       side_by_side "group"
       run_check "J" "vanished" vanish`,
    );
    expect(run.output).toContain("1 failed, 0 passed:");
    expect(run.status).toBe(1);
  });

  it.each(["", "0", "1", "-1", "-5", "abc", "$$", "$PPID"])(
    "does not take '%s' for a process it may signal",
    (pid) => {
      // Asks the predicate only; nothing is signaled.
      const run = ScriptRun.of("bash", [
        "-c",
        `source scripts/gate-runner.sh; is_own_check "${pid}"`,
      ]);
      expect(run.status).toBe(1);
    },
  );

  it("refuses a CNX_JOBS it cannot read, before running anything", () => {
    const run = runGate(SIX_CHECKS, "many");
    expect(run.output).toContain("CNX_JOBS must be a positive whole number");
    expect(run.status).toBe(1);
    expect(existsSync(join(dir, "events"))).toBe(false);
  });

  it.each([
    {
      check: "a check's own child",
      // A level below the process the runner started.
      script: (pidFile: string, endedFile: string) =>
        `bash -c 'echo $$ >"${pidFile}"; sleep 60; touch "${endedFile}"' & wait`,
      signals: 1,
    },
    {
      check: "a check that ignores the request, though asked to hurry",
      // Ends by itself, so a runner that fails this leaves nothing for long.
      script: (pidFile: string, endedFile: string) =>
        `trap "" TERM; echo $$ >"${pidFile}"; for _ in $(seq 150); do sleep 0.1; done; touch "${endedFile}"`,
      signals: 2,
    },
  ])("stops $check when it is stopped", async ({ script, signals }) => {
    const pidFile = join(dir, "pid");
    const endedFile = join(dir, "ended");
    writeFileSync(join(dir, "check.sh"), script(pidFile, endedFile));
    const gate = spawn(
      "bash",
      [
        "-c",
        gateScript(
          `side_by_side "group"\nrun_check "J" "slow" bash "${dir}/check.sh"\nrun_check "J" "slow too" sleep 60`,
        ),
      ],
      { cwd: ScriptRun.REPO_ROOT, env: environment("2"), stdio: "ignore" },
    );
    const exited = new Promise<number | null>((resolve) => {
      gate.on("exit", resolve);
    });
    await vi.waitUntil(
      () => existsSync(pidFile) && readFileSync(pidFile, "utf-8") !== "",
      { timeout: ToolProcess.TIME_LIMIT },
    );
    // Only ever asked whether it is there: signal 0 is never delivered. The
    // one process this test signals is the gate it spawned, by its handle.
    const pid = Number(readFileSync(pidFile, "utf-8"));
    expect(pid).toBeGreaterThan(1);
    const isThere = (): boolean => {
      try {
        return process.kill(pid, 0);
      } catch {
        return false;
      }
    };
    expect(isThere()).toBe(true);

    for (let sent = 0; sent < signals; sent += 1) {
      gate.kill("SIGTERM");
      await new Promise((resolve) => setTimeout(resolve, 700));
    }
    expect(await exited).toBe(143);
    // The system may take a moment to remove a process that was killed, so
    // this waits for that. One that ended by itself instead says so.
    await vi.waitUntil(() => !isThere(), { timeout: ToolProcess.TIME_LIMIT });
    expect(existsSync(endedFile)).toBe(false);
    expect(logDirectories()).toEqual([]);
  });
});
