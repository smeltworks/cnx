import { execFile } from "node:child_process";

import CompilerSilenceLimit from "./CompilerSilenceLimit";
import type ICompilerRun from "./types/ICompilerRun";

/** One run of a compiler, from its start to its end */
class CompilerProcess {
  /**
   * What `file` prints, run with `args` as an argument array and never by a
   * shell. It runs in this process's directory, with no input and for as
   * long as it takes, unless `how` says otherwise. Rejects with what it
   * printed until then when it fails, when it prints more than `maxBuffer`
   * bytes, and, as `stopped`, when its limit ended the run: how it ended after
   * that says nothing, since its output is cut off. One that failed and left a
   * program holding its output has failed, for its own reason. A run that
   * `how.stop` ends rejects too, whatever its compiler had come to: what it
   * printed may be cut off, and nothing asks for it.
   *
   * A process that exits before reading its input closes the pipe first; how
   * it exited is the run's answer, so that write's failure is not.
   */
  static run(
    file: string,
    args: readonly string[],
    how: ICompilerRun | null,
    maxBuffer: number,
  ): Promise<{ stdout: string; stderr: string }> {
    return new Promise((resolvePromise, reject) => {
      const child = execFile(
        file,
        args,
        {
          maxBuffer,
          ...(how === null ? {} : { cwd: how.cwd }),
          ...(how?.env === undefined ? {} : { env: how.env }),
        },
        (error, stdout, stderr) => {
          const stopped = limit?.end() ?? null;
          const isUnwanted = how?.stop?.aborted === true;
          if (error === null && stopped === null && !isUnwanted) {
            resolvePromise({ stdout, stderr });
            return;
          }
          const hasFailed = stopped === "outputHeld" && error !== null;
          reject(
            Object.assign(error ?? new Error("stopped before its end"), {
              stdout,
              stderr,
              stopped: hasFailed ? null : stopped,
            }),
          );
        },
      );
      const limit =
        how?.silence === undefined
          ? null
          : new CompilerSilenceLimit(child, how.silence);
      how?.stop?.addEventListener("abort", () =>
        CompilerSilenceLimit.halt(child),
      );
      child.stdin?.on("error", () => undefined);
      const content = how?.content ?? null;
      if (content === null) child.stdin?.end();
      else child.stdin?.end(content);
    });
  }
}

export default CompilerProcess;
