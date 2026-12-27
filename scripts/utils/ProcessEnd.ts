import type IProcessEnd from "../types/IProcessEnd";

/**
 * How a program ended, in words.
 *
 * A program that a limit stopped, one that crashed and one that never started
 * have no exit status, and a message built from the status alone then says
 * nothing. What `ToolProcess` and `ProcessPool` start, and the harness's
 * workers, are described here.
 */
class ProcessEnd {
  /** In one line: Node's own message repeats the command with every file. */
  static describe(end: IProcessEnd): string {
    if (end.error !== undefined) return end.error.message;
    if (end.timeLimit !== undefined) {
      return `stopped at its time limit of ${end.timeLimit / 1000} s`;
    }
    if (end.outputLimit !== undefined) {
      return `stopped at its output limit of ${end.outputLimit / 1024 ** 2} MiB`;
    }
    if (end.signal) return `stopped by ${end.signal}`;
    return `ended with exit status ${end.status}`;
  }
}

export default ProcessEnd;
