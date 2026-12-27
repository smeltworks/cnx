import type IToolOptions from "../types/IToolOptions";
import ToolProcess from "./ToolProcess";

/**
 * The CPU time a fixture's own program may use, in seconds. An endless loop is
 * a failure that a test has to show soon, and the fixtures need milliseconds.
 */
const CPU_SECONDS = 5;

/** Runs the program a `// test-execution` fixture was built into. */
class FixtureProgram {
  /**
   * What it printed, and why it failed or null.
   *
   * The limit is on its CPU time and not on the clock, which goes on while
   * other programs have the processor. A program that only waits uses none,
   * and is stopped by the limit of every tool.
   *
   * The limit is a soft one, so that the system ends the program with SIGXCPU,
   * which nothing else sends. At a hard limit it sends SIGKILL, as it does
   * when the memory runs out.
   *
   * @param launch - where and how it runs
   */
  static run(
    program: string,
    launch: IToolOptions = {},
  ): { stdout: string; failure: string | null } {
    const run = ToolProcess.run(
      "sh",
      ["-c", `ulimit -S -t ${CPU_SECONDS} && exec "$0"`, program],
      launch,
    );
    if (run.status === 0) return { stdout: run.stdout, failure: null };
    return {
      stdout: run.stdout,
      failure:
        run.signal === "SIGXCPU"
          ? `used up its ${CPU_SECONDS} s of CPU time, as an endless loop does`
          : run.end,
    };
  }
}

export default FixtureProgram;
