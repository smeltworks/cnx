import type { ChildProcess } from "node:child_process";

/** How many parts of silence reach the limit */
const PARTS = 60;

/**
 * Stops a compiler that prints nothing for too long.
 *
 * Only silence that this process could hear counts. While it works on another
 * file it empties no pipe, and a compiler with more to print waits. So the
 * silence is counted in parts, one each time this process comes round to it,
 * and however long it was away is one part. What the compiler prints starts
 * the count again: a slow machine takes its time, and is not stopped for it.
 *
 * `execFile`'s own `timeout` counts all time, this process's included. It also
 * throws away what the pipe still holds, so a compiler that had printed
 * everything and ended with 0 while this process was busy came back cut off,
 * as a success.
 */
class CompilerSilenceLimit {
  private silent = 0;
  private reached = false;
  private readonly timer: NodeJS.Timeout;

  constructor(
    private readonly compiler: Pick<ChildProcess, "kill" | "stderr" | "stdout">,
    milliseconds: number,
  ) {
    for (const pipe of [compiler.stdout, compiler.stderr]) {
      pipe?.on("data", () => {
        this.silent = 0;
      });
    }
    this.timer = setInterval(() => this.count(), milliseconds / PARTS);
  }

  /** Ends the count with the compiler's run; true when the limit stopped it */
  end(): boolean {
    clearInterval(this.timer);
    return this.reached;
  }

  private count(): void {
    this.silent++;
    if (this.silent < PARTS) return;
    clearInterval(this.timer);
    this.reached = true;
    this.compiler.kill("SIGKILL");
    // What it started, as gcc does cc1, goes on and holds the pipes open
    this.compiler.stdout?.destroy();
    this.compiler.stderr?.destroy();
  }
}

export default CompilerSilenceLimit;
