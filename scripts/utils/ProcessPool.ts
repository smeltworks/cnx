import { execFile, type ExecFileException } from "node:child_process";

import ExecFailure from "../../src/cnx/utils/ExecFailure";
import IExecFailure from "../../src/cnx/utils/types/IExecFailure";
import type IPooledEnd from "../types/IPooledEnd";
import type IProcessEnd from "../types/IProcessEnd";
import IProcessRunner from "../types/IProcessRunner";
import type IToolOptions from "../types/IToolOptions";
import ProcessEnd from "./ProcessEnd";
import ToolProcess from "./ToolProcess";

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

  /**
   * @param launch - the working folder and the environment of every program
   *   that it starts. What is left out is as for this process.
   */
  constructor(
    limit: number,
    readonly launch: Pick<IToolOptions, "cwd" | "env"> = {},
  ) {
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
    return (await this.end(command, args, timeout)).failure;
  }

  /** The same, for a program whose output is read when it exits 0. */
  async end(
    command: string,
    args: readonly string[],
    timeout: number,
  ): Promise<IPooledEnd> {
    await this.takePlace();
    try {
      return await this.execute(command, args, timeout);
    } finally {
      this.givePlace();
    }
  }

  private execute(
    command: string,
    args: readonly string[],
    timeout: number,
  ): Promise<IPooledEnd> {
    return new Promise((resolve) => {
      try {
        const child = execFile(
          command,
          [...args],
          {
            ...this.launch,
            encoding: "utf-8",
            timeout,
            maxBuffer: ToolProcess.OUTPUT_LIMIT,
          },
          (error, stdout, stderr) => {
            // A program that was stopped may still exit with a status of its
            // own. That says nothing: its work and its output were cut off.
            const stopped = child.killed || error?.killed === true;
            if (error === null && !stopped) {
              resolve({ stdout, failure: null });
              return;
            }
            const limit = stopped
              ? ProcessPool.limitReached(error, timeout)
              : null;
            const failure = ProcessPool.failureOf(error, limit);
            resolve({ stdout, failure: { ...failure, stdout, stderr } });
          },
        );
      } catch (error: unknown) {
        // Arguments the system does not take, such as too many, throw at once
        resolve({ stdout: "", failure: ExecFailure.of(error) });
      }
    });
  }

  /** The limit that stopped a program which one of the two did stop */
  private static limitReached(
    error: ExecFileException | null,
    timeLimit: number,
  ): IProcessEnd {
    return error?.code === "ERR_CHILD_PROCESS_STDIO_MAXBUFFER"
      ? { outputLimit: ToolProcess.OUTPUT_LIMIT }
      : { timeLimit };
  }

  /** @param limit - the limit that stopped the program, if one did */
  private static failureOf(
    error: ExecFileException | null,
    limit: IProcessEnd | null,
  ): IExecFailure {
    const failure = ExecFailure.of(error);
    return {
      ...failure,
      message: ProcessEnd.describe(
        limit ?? {
          // It did not start
          error: typeof error?.code === "string" ? error : undefined,
          signal: failure.signal,
          status: failure.status,
        },
      ),
      status: limit === null ? failure.status : undefined,
    };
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
