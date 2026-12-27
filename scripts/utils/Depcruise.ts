import { join } from "node:path";

import type IDepcruiseViolation from "../types/IDepcruiseViolation";
import ToolProcess from "./ToolProcess";

/**
 * dependency-cruiser, run through the SAME binary and config `npm run
 * depcruise` uses, so a gate built on its output and the architecture rules
 * cannot drift apart. Shared by `parse-tree-sites.ts` (#1317) and `layout.ts`
 * (#1443): two gates each spawning it would be two copies of the flags below.
 */
class Depcruise {
  /**
   * Every violation dependency-cruiser reports for the whole config.
   *
   * `depcruise` exits non-zero when there are ERROR-severity violations, but a
   * sibling rule going red must not make a caller throw something unreadable
   * instead of reporting its own result, so the exit code is ignored and the
   * JSON is what is trusted. A run that was stopped has written only a part of
   * it, so that one throws.
   */
  static violations(rootDir: string): readonly IDepcruiseViolation[] {
    const bin = join(rootDir, "node_modules", ".bin", "depcruise");
    const run = ToolProcess.run(
      bin,
      ["src", "--config", ".dependency-cruiser.cjs", "--output-type", "json"],
      { cwd: rootDir },
    );
    ToolProcess.statusOf("dependency-cruiser", run);
    if (run.stdout === "") {
      throw new Error(`dependency-cruiser: ${ToolProcess.reasonOf(run)}`);
    }
    const parsed: unknown = JSON.parse(run.stdout);
    const summary = (parsed as { summary?: { violations?: unknown } }).summary;
    if (!Array.isArray(summary?.violations)) {
      throw new Error(
        "dependency-cruiser returned no `summary.violations` array -- its JSON " +
          "shape changed, or the run produced no output",
      );
    }
    return summary.violations as readonly IDepcruiseViolation[];
  }
}

export default Depcruise;
