import { resolve } from "node:path";

import IMisraRunOptions from "../types/IMisraRunOptions";
import IProcessRunner from "../types/IProcessRunner";
import IToolFailure from "../types/IToolFailure";
import CleanResults from "./CleanResults";
import IncludeClosure from "./IncludeClosure";
import MisraAnalysis from "./MisraAnalysis";
import MisraControl from "./MisraControl";
import MisraKey from "./MisraKey";

/**
 * The MISRA analysis of many files, without those that were clean last time
 * and that nothing has changed for.
 *
 * Only a clean result is remembered, so a failure is found again and reported
 * in full by every run. A file is analyzed whenever it is not certain that its
 * result would be the same.
 *
 * cppcheck and its addon are checked first. When they miss a violation that is
 * there, that is all a run reports: their silence about a file is no clean
 * result, and it was remembered as one (#1811).
 */
class MisraRun {
  static async run(
    runner: IProcessRunner,
    options: IMisraRunOptions,
  ): Promise<IToolFailure[]> {
    const broken = await MisraControl.run(runner, options.argsForControl);
    if (broken.length > 0) return broken;

    const store = options.full
      ? CleanResults.empty(options.storePath)
      : CleanResults.load(options.storePath, options.files);
    const changed = options.files.filter((file) => {
      const key = MisraRun.keyOf(file, options, []);
      return key === null || !store.isClean(file, key);
    });
    console.log(
      `  MISRA: ${changed.length} to analyze, ` +
        `${options.files.length - changed.length} unchanged since a clean result`,
    );

    const failures = await Promise.all(
      changed.map((file) => MisraRun.analyze(runner, file, options, store)),
    );
    store.write();
    return failures.flat();
  }

  private static async analyze(
    runner: IProcessRunner,
    file: string,
    options: IMisraRunOptions,
    store: CleanResults,
  ): Promise<readonly IToolFailure[]> {
    const before = MisraRun.keyOf(file, options, []);
    const result = await MisraAnalysis.run(runner, file, options.argsFor(file));
    if (result.failures.length > 0 || before === null) return result.failures;

    // The result belongs to the key only if no file changed meanwhile, and if
    // the key covers all that cppcheck says it read
    const after = MisraRun.keyOf(file, options, result.filesRead);
    if (after === before && result.filesRead.length > 0) {
      store.remember(file, before);
    }
    return result.failures;
  }

  /**
   * The key of `file` as it is on disk now, or null when it has none, or when
   * one of `filesRead` is outside what the key covers.
   */
  private static keyOf(
    file: string,
    options: IMisraRunOptions,
    filesRead: readonly string[],
  ): string | null {
    if (options.sharedKey === null) return null;
    const args = options.argsFor(file);
    const closure = IncludeClosure.of(file, args);
    if (closure === null) return null;
    return filesRead.every((read) => closure.files.has(resolve(read)))
      ? MisraKey.of(options.sharedKey, args, closure)
      : null;
  }
}

export default MisraRun;
