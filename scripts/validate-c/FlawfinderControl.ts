import type ICheckReport from "../types/ICheckReport";
import type IProcessRunner from "../types/IProcessRunner";
import CheckReport from "./CheckReport";
import Flawfinder from "./Flawfinder";
import KnownFaults from "./KnownFaults";

const FAULTS: Readonly<Record<string, string>> = {
  "a call of strcpy":
    "void copy(char *to, const char *from) { strcpy(to, from); }",
};

/**
 * A check of flawfinder itself, on every run. It exits 0 whatever it finds
 * unless it is told not to, so without one option every file would pass
 * (#1811). It is run the same way for every file, so one control is enough.
 */
class FlawfinderControl {
  static async run(runner: IProcessRunner): Promise<ICheckReport> {
    const message = await KnownFaults.problem("c", FAULTS, (path) =>
      Flawfinder.run(runner, [path]),
    );
    return CheckReport.failed(
      message === null
        ? []
        : [{ tool: "flawfinder", file: "control", message }],
    );
  }
}

export default FlawfinderControl;
