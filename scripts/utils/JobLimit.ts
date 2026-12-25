/**
 * How many jobs a check may run at once.
 *
 * `CNX_JOBS` is the one setting: the integration harness, vitest and the C
 * validation tools all read it here, so a developer sets one number and every
 * check keeps to it. Unset, a check uses every core it may run on. The gate and
 * the pre-push hook then set it to one job per physical core
 * (`scripts/check-limits.sh`), so that they leave the machine usable.
 */

import { availableParallelism } from "node:os";

class JobLimit {
  /**
   * The limit `CNX_JOBS` names, or every available core when it is unset. A
   * value that is not a positive whole number is an error: falling back to
   * every core would do the opposite of what the setting asks.
   */
  static of(setting: string | undefined): number {
    if (setting === undefined || setting === "") return availableParallelism();
    if (!/^[1-9]\d*$/.test(setting)) {
      throw new Error(
        `CNX_JOBS must be a positive whole number, not '${setting}'`,
      );
    }
    return Number.parseInt(setting, 10);
  }
}

export default JobLimit;
