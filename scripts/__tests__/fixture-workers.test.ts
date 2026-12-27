import { type ChildProcess, fork } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import type TWorkerRequest from "../types/TWorkerRequest";
import FixtureScheduler from "../utils/FixtureScheduler";
import FixtureWorkers from "../utils/FixtureWorkers";

/**
 * A real process that speaks the worker's protocol. The first word of a
 * fixture's name says what it does to the worker that runs it.
 */
const WORKER = `
let ready = false;
const answer = (cnxFile, result) =>
  process.send({ type: "result", cnxFile, result });
const actions = {
  pass: (fixture) => answer(fixture, { passed: ready }),
  kill: () => process.kill(process.pid, "SIGKILL"),
  exit: () => process.exit(3),
  last: (fixture) => {
    answer(fixture, { passed: true });
    process.kill(process.pid, "SIGKILL");
  },
};
process.on("message", (request) => {
  if (request.type === "init") {
    setTimeout(() => {
      ready = true;
      process.send({ type: "ready" });
    }, Number(process.argv[2]));
    return;
  }
  actions[request.cnxFile.split("-")[0]](request.cnxFile);
});
process.send({ type: "loaded" });
`;

const INIT: TWorkerRequest = {
  type: "init",
  rootDir: "/",
  gcc: false,
  options: {},
};

describe("FixtureWorkers", () => {
  let folder: string;
  let script: string;
  let started: ChildProcess[];
  let taken: string[];

  beforeEach(() => {
    folder = mkdtempSync(join(tmpdir(), "cnx-fixture-workers-"));
    script = join(folder, "worker.mjs");
    writeFileSync(script, WORKER);
    started = [];
    taken = [];
  });

  afterEach(() => {
    rmSync(folder, { recursive: true, force: true });
  });

  /** Starts the script above, `delay` ms slow to say that it is ready. */
  function startWorker(delay = 0): ChildProcess {
    return fork(script, [String(delay)]);
  }

  /** Runs `fixtures` in workers that `start` gives, and collects every result. */
  async function run(
    fixtures: string[],
    places: number,
    start: () => ChildProcess = startWorker,
    helpersOf: (fixture: string) => string[] = () => [],
  ): Promise<{ workers: FixtureWorkers; scheduler: FixtureScheduler }> {
    const scheduler = new FixtureScheduler(fixtures, helpersOf);
    const workers = new FixtureWorkers(
      scheduler,
      () => {
        const worker = start();
        started.push(worker);
        return worker;
      },
      INIT,
      (cnxFile) => ({ type: "test", cnxFile, updateMode: false }),
      (fixture, result) =>
        taken.push(`${fixture} ${result.passed ? "passed" : result.message}`),
    );
    await workers.run(places);
    return { workers, scheduler };
  }

  const lost = (fixture: string, end: string): string =>
    `${fixture} The worker process that ran it was lost: ${end}`;

  it("runs every fixture, and leaves no worker behind", async () => {
    const { workers } = await run(["pass-1", "pass-2", "pass-3"], 2);

    expect(taken.sort((a, b) => a.localeCompare(b))).toEqual([
      "pass-1 passed",
      "pass-2 passed",
      "pass-3 passed",
    ]);
    expect(workers.losses).toEqual([]);
    expect(started).toHaveLength(2);
    expect(started.every((worker) => !worker.connected)).toBe(true);
  });

  it("replaces a worker that dies, and fails only the fixture it had", async () => {
    await run(["kill-1", "pass-1", "exit-1", "pass-2"], 1);

    expect(taken).toEqual([
      lost("kill-1", "stopped by SIGKILL"),
      "pass-1 passed",
      lost("exit-1", "ended with exit status 3"),
      "pass-2 passed",
    ]);
    expect(started).toHaveLength(3);
  });

  it("gives up after three workers in a row that finish nothing", async () => {
    const { scheduler } = await run(
      ["kill-1", "kill-2", "kill-3", "kill-4", "pass-1"],
      1,
    );

    expect(taken).toHaveLength(3);
    expect(started).toHaveLength(3);
    expect(scheduler.pendingCount).toBe(2);
  });

  it("counts again from a worker that finished a fixture", async () => {
    const fixtures = ["kill-1", "kill-2", "pass-1", "kill-3", "kill-4"];
    await run([...fixtures, "pass-2"], 1);

    expect(taken).toHaveLength(6);
    expect(taken.at(-1)).toBe("pass-2 passed");
  });

  it("takes one result from a worker that sent it just before it died", async () => {
    await run(["last-1"], 1);

    expect(taken).toEqual(["last-1 passed"]);
  });

  it("lets a fixture run whose helper a lost worker held", async () => {
    await run(["kill-1", "pass-1"], 2, startWorker, () => ["/t/shared.cnx"]);

    expect(taken).toEqual([
      lost("kill-1", "stopped by SIGKILL"),
      "pass-1 passed",
    ]);
  });

  it("hands a worker no fixture before it says that it is ready", async () => {
    // The slow one is asked each time the fast one brings a result
    const delays = [400, 0];
    await run(["pass-1", "pass-2", "pass-3"], 2, () =>
      startWorker(delays.shift()),
    );

    expect(taken).toEqual(["pass-1 passed", "pass-2 passed", "pass-3 passed"]);
  });

  describe("ends, and says why, when no worker gets as far as a fixture", () => {
    it.each([
      {
        what: "it ends while it loads",
        start: () =>
          fork(script, [], { execArgv: ["--no-such-option"], silent: true }),
        why: "ended with exit status 9",
      },
      {
        what: "there is no program to start",
        start: () => fork(script, [], { execPath: "/no/such/node" }),
        why: "spawn /no/such/node ENOENT",
      },
      {
        what: "the system refuses to start one",
        start: (): ChildProcess => {
          throw new Error("spawn ENOMEM");
        },
        why: "spawn ENOMEM",
      },
    ])("because $what", async ({ start, why }) => {
      const { workers, scheduler } = await run(["pass-1", "pass-2"], 1, start);

      expect(workers.losses).toEqual([why, why, why]);
      expect(scheduler.pendingCount).toBe(2);
      expect(taken).toEqual([]);
    });
  });
});
