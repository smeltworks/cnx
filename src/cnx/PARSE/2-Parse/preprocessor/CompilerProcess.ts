import { execFile } from "node:child_process";

import type ICompilerRun from "./types/ICompilerRun";

/** One run of a compiler, from its start to its end */
class CompilerProcess {
  /**
   * What `file` prints, run with `args` as an argument array and never by a
   * shell. It runs in this process's directory, with no input and for as
   * long as it takes, unless `how` says otherwise. Rejects when it fails or
   * prints more than `maxBuffer` bytes, with what it printed until then.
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
          ...(how?.timeout === undefined
            ? {}
            : { timeout: how.timeout, killSignal: "SIGKILL" as const }),
        },
        (error, stdout, stderr) => {
          if (error === null) {
            resolvePromise({ stdout, stderr });
          } else {
            reject(Object.assign(error, { stdout, stderr }));
          }
        },
      );
      child.stdin?.on("error", () => undefined);
      const content = how?.content ?? null;
      if (content === null) child.stdin?.end();
      else child.stdin?.end(content);
    });
  }
}

export default CompilerProcess;
