import { execFile, type ExecFileException } from "node:child_process";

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
  /**
   * How much output a program may print before it is cut off. Node's 1 MiB
   * default was smaller than cppcheck's MISRA output for a file that reads
   * its target's C library headers, which can be several MiB of library
   * findings alone.
   */
  static readonly MAX_BUFFER = 64 * 1024 * 1024;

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
   * @returns how it failed, or null when it exited 0. `message` says how it
   *   ended, and there is a `status` only when it ended by itself.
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
    return new Promise((resolve) => {
      try {
        const child = execFile(
          command,
          [...args],
          {
            encoding: "utf-8",
            timeout,
            maxBuffer: ProcessPool.MAX_BUFFER,
          },
          (error, stdout, stderr) => {
            // A program that was stopped may still exit with a status of its
            // own. That says nothing: its work and its output were cut off.
            const stopped = child.killed || error?.killed === true;
            if (error === null && !stopped) {
              resolve(null);
              return;
            }
            const failure = ExecFailure.of(error);
            resolve({
              message: ProcessPool.howItEnded(error, stopped, timeout),
              stdout,
              stderr,
              status: stopped ? undefined : failure.status,
              signal: failure.signal,
            });
          },
        );
      } catch (error: unknown) {
        // Arguments the system does not take, such as too many, throw at once
        resolve(ExecFailure.of(error));
      }
    });
  }

  /** In one line: Node's own message repeats the command with every file. */
  private static howItEnded(
    error: ExecFileException | null,
    stopped: boolean,
    timeout: number,
  ): string {
    // It did not start, or it printed more than Node keeps
    if (typeof error?.code === "string") return error.message;
    if (stopped) return `stopped at its time limit of ${timeout / 1000} s`;
    if (error?.signal) return `stopped by ${error.signal}`;
    return `ended with exit status ${error?.code}`;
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
