import type ICheckReport from "../types/ICheckReport";
import type IToolFailure from "../types/IToolFailure";

/** Builds what a check reports. */
class CheckReport {
  static readonly CLEAN: ICheckReport = { failures: [], skipped: [] };

  /** Every one of these fails the check. */
  static failed(failures: readonly IToolFailure[]): ICheckReport {
    return { failures, skipped: [] };
  }

  /**
   * A file that could not be analyzed. It fails the check, so that it is never
   * taken for a clean one.
   *
   * The exception is a file of a fixture that cannot be compiled without
   * destroying what it tests, marked `// test-transpile-only` and
   * `// test-uncompilable`. A `test-transpile-only` marker alone does not
   * excuse a stale or broken fixture that can compile: only this case is
   * skipped, and the skip is printed.
   */
  static unanalyzed(
    problem: IToolFailure,
    uncompilable: boolean,
  ): ICheckReport {
    return uncompilable
      ? { failures: [], skipped: [problem] }
      : CheckReport.failed([problem]);
  }

  static join(reports: readonly ICheckReport[]): ICheckReport {
    return {
      failures: reports.flatMap((report) => report.failures),
      skipped: reports.flatMap((report) => report.skipped),
    };
  }
}

export default CheckReport;
