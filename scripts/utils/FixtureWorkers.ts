import type { ChildProcess } from "node:child_process";

import CaughtError from "../../src/cnx/utils/CaughtError";
import type ITestResult from "../types/ITestResult";
import type TWorkerReply from "../types/TWorkerReply";
import type TWorkerRequest from "../types/TWorkerRequest";
import type FixtureScheduler from "./FixtureScheduler";
import ProcessEnd from "./ProcessEnd";

/**
 * How many workers of one place may end in a row before one of them finishes
 * a fixture. A machine that is short of memory for a moment loses a worker or
 * two, and the next one works. After three, a fourth would only take longer
 * to say the same.
 */
const FRUITLESS_WORKERS = 3;

/** What the harness knows of a living worker. */
interface IWorker {
  readonly process: ChildProcess;
  /**
   * It has read its `init`. A worker that is only connected has not been told
   * which tools exist, and it would fail the fixture it is handed.
   */
  ready: boolean;
  /** The fixture it runs, or null while it has none */
  fixture: string | null;
  /** How many fixtures it has finished */
  finished: number;
  /** Why it did not start */
  startError?: Error;
}

/**
 * The worker processes that run fixtures side by side.
 *
 * Each place holds one worker, and a worker that dies is replaced. The run
 * ends when no worker is left, so it cannot wait for one that is gone. A
 * fixture that a worker took with it gets a failed result. One that no worker
 * was left to run gets none, and the run's account names it.
 */
class FixtureWorkers {
  /** How each worker was lost that had no fixture whose result could say it */
  readonly losses: string[] = [];

  private readonly living = new Set<IWorker>();

  constructor(
    private readonly scheduler: FixtureScheduler,
    /** Starts a worker process, connected by a channel */
    private readonly start: () => ChildProcess,
    private readonly init: TWorkerRequest,
    private readonly requestFor: (fixture: string) => TWorkerRequest,
    private readonly take: (fixture: string, result: ITestResult) => void,
  ) {}

  /** Run the scheduler's fixtures, at most `places` at a time. */
  async run(places: number): Promise<void> {
    await Promise.all(Array.from({ length: places }, () => this.keepPlace()));
  }

  /** Keep a worker at this place for as long as fixtures wait. */
  private async keepPlace(): Promise<void> {
    let fruitless = 0;
    while (this.scheduler.pendingCount > 0 && fruitless < FRUITLESS_WORKERS) {
      const finished = await this.employ();
      fruitless = finished > 0 ? 0 : fruitless + 1;
    }
  }

  /** One worker, from its start to its end: how many fixtures it finished. */
  private employ(): Promise<number> {
    return new Promise((resolve) => {
      let child: ChildProcess;
      try {
        child = this.start();
      } catch (error: unknown) {
        // Without memory the system refuses it here, not with an "error" event
        this.losses.push(CaughtError.messageOf(error));
        resolve(0);
        return;
      }
      const worker: IWorker = {
        process: child,
        ready: false,
        fixture: null,
        finished: 0,
      };
      this.living.add(worker);
      child.on("message", (reply: TWorkerReply) => this.hear(worker, reply));
      child.on("error", (error) => {
        // One that did not start has no process id. Any other cannot be
        // reached, and waiting for its answer would be waiting for ever.
        if (child.pid === undefined) worker.startError = error;
        child.kill();
      });
      // The last event of a worker, after every message that it still sent
      child.on("close", (status, signal) => {
        this.lose(
          worker,
          ProcessEnd.describe({ error: worker.startError, signal, status }),
        );
        resolve(worker.finished);
      });
    });
  }

  private hear(worker: IWorker, reply: TWorkerReply): void {
    if (reply.type === "loaded") {
      worker.process.send(this.init);
      return;
    }
    if (reply.type === "ready") {
      worker.ready = true;
    } else {
      worker.finished += 1;
      this.finish(worker, reply.cnxFile, reply.result);
    }
    this.offerWork();
  }

  /** The fixture is done with: others may write its helpers now. */
  private finish(worker: IWorker, fixture: string, result: ITestResult): void {
    worker.fixture = null;
    this.scheduler.release(fixture);
    this.take(fixture, result);
  }

  private lose(worker: IWorker, end: string): void {
    this.living.delete(worker);
    if (worker.fixture !== null) {
      this.finish(worker, worker.fixture, {
        passed: false,
        message: `The worker process that ran it was lost: ${end}`,
      });
    } else if (this.scheduler.pendingCount > 0) {
      this.losses.push(end);
    }
    this.offerWork();
  }

  /**
   * Hand every idle worker a fixture, or end it when none waits.
   *
   * All of them are asked, and not only the one that has just answered: the
   * helper it released may be what another one waits for, and nothing else
   * would wake that one (#1488).
   */
  private offerWork(): void {
    for (const worker of this.living) {
      if (worker.fixture !== null) continue;
      if (this.scheduler.pendingCount === 0) {
        worker.process.kill();
      } else if (worker.ready) {
        this.hand(worker);
      }
    }
  }

  private hand(worker: IWorker): void {
    const fixture = this.scheduler.claim();
    // Each one that waits shares a helper with one that runs
    if (fixture === null) return;
    worker.fixture = fixture;
    worker.process.send(this.requestFor(fixture));
  }
}

export default FixtureWorkers;
