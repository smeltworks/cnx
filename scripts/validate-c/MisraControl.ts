import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import MisraBaseline from "../misra-baseline";
import MisraDump from "../misra-dump";
import type IMisraViolation from "../types/IMisraViolation";
import type IProcessRunner from "../types/IProcessRunner";
import type IToolFailure from "../types/IToolFailure";
import MisraAnalysis from "./MisraAnalysis";

/** A violation of Rule 11.9, and a function with no declaration (Rule 8.4). */
const PROBE = `static int *p = {0};
void undeclared(void) {}
`;

/**
 * A check of cppcheck and its MISRA addon themselves, on every run: a known
 * violation has to show up in each of the two places a file's are read from.
 *
 * - What the addon prints. Without `--enable=style` it printed nothing, and
 *   every file passed (#1057).
 * - cppcheck's `--dump`, for the Rule 11.9 guard (#1610). It reads attributes
 *   there (`isPointer`, `isArray`, the `{ 0 }` tokens), and would find nothing
 *   in the dump of a cppcheck that names or splits them differently.
 */
class MisraControl {
  /** @param argsFor - every argument cppcheck gets for a file */
  static async run(
    runner: IProcessRunner,
    argsFor: (file: string) => readonly string[],
  ): Promise<IToolFailure[]> {
    const dir = mkdtempSync(join(tmpdir(), "cnx-misra-control-"));
    try {
      const probe = join(dir, "probe.c");
      writeFileSync(probe, PROBE, "utf-8");
      const reading = await MisraAnalysis.read(runner, probe, argsFor(probe));
      if (reading.failure !== null) return [reading.failure];
      return [
        ...MisraControl.missing(
          "8.4",
          "what cppcheck's MISRA addon prints",
          MisraBaseline.parseViolations(reading.output),
        ),
        ...MisraControl.missing(
          "11.9",
          "this cppcheck's dump",
          MisraDump.findings(reading.dump),
        ),
      ];
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }

  /** The failure that a rule's one violation is not among what was found. */
  private static missing(
    rule: string,
    place: string,
    found: readonly IMisraViolation[],
  ): IToolFailure[] {
    const { length } = found.filter(
      (violation) => violation.ruleId === `misra-c2012-${rule}`,
    );
    if (length === 1) return [];
    const message = `${length} violations of Rule ${rule} in ${place} for a file with 1, so its silence about the other files says nothing`;
    return [{ tool: "MISRA", file: "control", message }];
  }
}

export default MisraControl;
