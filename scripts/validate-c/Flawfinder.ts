import type ICheckReport from "../types/ICheckReport";
import type IProcessRunner from "../types/IProcessRunner";
import CheckReport from "./CheckReport";
import ToolRun from "./ToolRun";

/**
 * Runs flawfinder over all files at once. It reads the text alone, so it is not
 * told what a file is for.
 */
class Flawfinder {
  static async run(
    runner: IProcessRunner,
    paths: readonly string[],
  ): Promise<ICheckReport> {
    const failures = await ToolRun.failures(runner, {
      tool: "flawfinder",
      file: `${paths.length} files`,
      command: "flawfinder",
      args: [
        "--minlevel=3",
        "--error-level=3",
        "--dataonly",
        "--quiet",
        ...paths,
      ],
    });
    return CheckReport.failed(failures);
  }
}

export default Flawfinder;
