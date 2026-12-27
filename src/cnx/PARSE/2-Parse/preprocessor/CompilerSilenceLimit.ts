import type { ChildProcess } from "node:child_process";

import type TCompilerStop from "./types/TCompilerStop";

/** How many parts of silence reach the limit */
const PARTS = 60;

/** How many times the limit a compiler that prints now and then may run */
const RUNS = 10;

/** What the limit uses of a compiler's process */
type TLimited = Pick<
  ChildProcess,
  "exitCode" | "kill" | "signalCode" | "stderr" | "stdout"
>;

/**
 * Stops a compiler that prints nothing for too long.
 *
 * Only silence that this process could hear counts. While it works on another
 * file it empties no pipe, and a compiler with more to print waits. So the
 * silence is counted in parts, one each time this process comes round to it,
 * and however long it was away is one part. What the compiler prints starts
 * the count again: a slow machine takes its time, and is not stopped for it.
 * Far more parts than any file takes are the end all the same, of a compiler
 * that prints now and then and never ends.
 *
 * A compiler's output can stay open after it: what it started, as a wrapper
 * starts a server, holds the same pipes. The compiler then has its own end,
 * and what such a program prints is not the compiler's.
 *
 * `execFile`'s own `timeout` counts all time, this process's included. It also
 * throws away what the pipe still holds, so a compiler that had printed
 * everything and ended with 0 while this process was busy came back cut off,
 * as a success.
 */
class CompilerSilenceLimit {
  static readonly RUNS = RUNS;

  private silent = 0;
  private counted = 0;
  private stopped: TCompilerStop | null = null;
  private readonly timer: NodeJS.Timeout;

  constructor(
    private readonly compiler: TLimited,
    milliseconds: number,
  ) {
    for (const pipe of [compiler.stdout, compiler.stderr]) {
      pipe?.on("data", () => {
        if (!this.hasEnded()) this.silent = 0;
      });
    }
    this.timer = setInterval(() => this.count(), milliseconds / PARTS);
  }

  /** Ends `compiler`, and what cnx hears of its run */
  static halt(compiler: Pick<TLimited, "kill" | "stderr" | "stdout">): void {
    // Nothing is sent to a compiler that has ended
    compiler.kill("SIGKILL");
    // What it started, as gcc does cc1, goes on and holds the pipes open
    compiler.stdout?.destroy();
    compiler.stderr?.destroy();
  }

  /** Ends the count with the run; why the limit stopped it, or null */
  end(): TCompilerStop | null {
    clearInterval(this.timer);
    return this.stopped;
  }

  private hasEnded(): boolean {
    return this.compiler.exitCode !== null || this.compiler.signalCode !== null;
  }

  private count(): void {
    this.silent++;
    this.counted++;
    if (this.silent >= PARTS) {
      this.stop(this.hasEnded() ? "outputHeld" : "silent");
    } else if (this.counted >= PARTS * RUNS) {
      this.stop("endless");
    }
  }

  private stop(why: TCompilerStop): void {
    clearInterval(this.timer);
    this.stopped = why;
    CompilerSilenceLimit.halt(this.compiler);
  }
}

export default CompilerSilenceLimit;
