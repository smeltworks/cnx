import type TargetMatrix from "../TargetMatrix";

/**
 * What a process of the harness validates its fixtures with. The parent makes
 * one for itself, and each worker makes its own.
 *
 * Static analysis tools (cppcheck, clang-tidy, MISRA, flawfinder) run as a
 * separate batch step via `npm run validate:c` / scripts/batch-validate.ts,
 * not during per-file integration tests.
 */
interface ITools {
  gcc: boolean;
  /** The targets that fixtures run under, and the compiler of each */
  matrix: TargetMatrix;
}

export default ITools;
