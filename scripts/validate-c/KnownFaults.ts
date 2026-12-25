import type ICheckReport from "../types/ICheckReport";
import ControlFiles from "./ControlFiles";

/**
 * Faults that a check has to report, on every run. That a tool says nothing
 * about a file means something only if it speaks up about a wrong one (#1811).
 */
class KnownFaults {
  /**
   * What to fail a tool with whose check passes a file with a fault, or null
   * when it reports all of them.
   *
   * Each fault is alone in its file, because one can hide another: clang does
   * not look for a missing return value in a file that has an error.
   *
   * @param faults - each fault by its name, and a line of code that has it
   * @param check - checks a file in the way it checks a generated one
   */
  static async problem(
    extension: string,
    faults: Readonly<Record<string, string>>,
    check: (path: string) => Promise<ICheckReport>,
  ): Promise<string | null> {
    const reports = await ControlFiles.during((write) =>
      Promise.all(
        Object.values(faults).map((line, index) =>
          check(write(`fault-${index}.${extension}`, `${line}\n`)),
        ),
      ),
    );
    const missed = Object.keys(faults).filter(
      (_name, index) => reports[index]!.failures.length === 0,
    );
    return missed.length === 0
      ? null
      : `it passes a file with each of these faults: ${missed.join(", ")}. So its silence about the other files says nothing`;
  }
}

export default KnownFaults;
