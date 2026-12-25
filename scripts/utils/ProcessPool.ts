import { execFile } from "node:child_process";

import ExecFailure from "../../src/cnx/utils/ExecFailure";
import IExecFailure from "../../src/cnx/utils/types/IExecFailure";
import IProcessRunner from "../types/IProcessRunner";

/**
 * Runs external programs side by side, never more than `limit` at once.
 *
 * One pool is shared by every tool of a check, so that the limit is on their
 * total. A program waits for a free place, and places are given in the order
 * they were asked for. It starts programs from an argument array, never a
 * shell.
 */
class ProcessPool implements IProcessRunner {
  private free: number;
  private readonly waiting: (() => void)[] = [];

  constructor(limit: number) {
    this.free = limit;
  }

  /**
   * Run one program to its end.
   *
   * @param timeout - milliseconds it may run, counted from its start and not
   *   from this call, so that time spent waiting for a place is free
   * @returns how it failed, or null when it exited 0
   */
  async run(
    command: string,
    args: readonly string[],
    timeout: number,
  ): Promise<IExecFailure | null> {
    await this.takePlace();
    try {
      return await ProcessPool.execute(command, args, timeout);
    } finally {
      this.givePlace();
    }
  }

  private static execute(
    command: string,
    args: readonly string[],
    timeout: number,
  ): Promise<IExecFailure | null> {
    return new Promise((resolve, reject) => {
      try {
        execFile(
          command,
          [...args],
          { encoding: "utf-8", timeout },
          (error, stdout, stderr) => {
            resolve(
              error === null
                ? null
                : ExecFailure.of(Object.assign(error, { stdout, stderr })),
            );
          },
        );
      } catch (error: unknown) {
        reject(error);
      }
    });
  }

  private takePlace(): Promise<void> {
    if (this.free > 0) {
      this.free -= 1;
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      this.waiting.push(resolve);
    });
  }

  /** The place goes straight to the next in line, so `free` cannot overshoot. */
  private givePlace(): void {
    const next = this.waiting.shift();
    if (next === undefined) this.free += 1;
    else next();
  }
}

export default ProcessPool;
