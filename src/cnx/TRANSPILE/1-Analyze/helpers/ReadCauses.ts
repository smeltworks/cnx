import { basename } from "node:path";
import type ITranspileError from "../../../types/ITranspileError";
import AdrProvenance from "../../../instrumentation/AdrProvenance";

/** ADR-044's rule table for a bounded place read before it is written */
const BOUNDED_DEFINE_BEFORE_USE = "bounded-define-before-use";

/**
 * ADR-015: one report per cause. An E0381 leads to one read; the same read
 * reached at several sites, in one file or several, is reported once, at the
 * first site in the run's walk order, and its help names each other site.
 */
class ReadCauses {
  /**
   * `byFile`, each file's errors in walk order, with every read reported once
   */
  static onePerCause(
    byFile: ReadonlyMap<string, readonly ITranspileError[]>,
  ): Map<string, readonly ITranspileError[]> {
    const kept = new Map<string, { file: string; error: ITranspileError }>();
    const others = new Map<ITranspileError, string[]>();
    for (const [file, errors] of byFile) {
      const inOrder = [...errors].sort(
        (a, b) => a.line - b.line || a.column - b.column,
      );
      for (const error of inOrder) {
        if (error.cause === undefined) continue;
        const first = kept.get(error.cause.read);
        if (first === undefined) {
          kept.set(error.cause.read, { file, error });
          others.set(error, []);
          continue;
        }
        const where =
          first.file === file
            ? `${error.line}:${error.column}`
            : `${basename(file)}:${error.line}:${error.column}`;
        others.get(first.error)!.push(`${error.cause.use} at ${where}`);
      }
    }
    const merged = new Map<string, readonly ITranspileError[]>();
    for (const [file, errors] of byFile) {
      const kept = errors.filter(
        (error) => error.cause === undefined || others.has(error),
      );
      ReadCauses.recordBounded(file, kept);
      merged.set(
        file,
        kept.map((error) => ReadCauses.withOthers(error, others.get(error))),
      );
    }
    return merged;
  }

  /**
   * ADR-044's provenance, where a report of a bounded part is kept: one
   * reported at another site records nothing
   */
  private static recordBounded(
    file: string,
    kept: readonly ITranspileError[],
  ): void {
    AdrProvenance.beginFile(file);
    for (const error of kept) {
      if (error.cause?.adr !== "044") continue;
      AdrProvenance.record(
        "044",
        error,
        BOUNDED_DEFINE_BEFORE_USE,
        error.declaredAt ?? "its-position",
      );
    }
  }

  /** `error`, its help naming `also`, the other sites that reach its read */
  private static withOthers(
    error: ITranspileError,
    also: readonly string[] | undefined,
  ): ITranspileError {
    if (also === undefined || also.length === 0) return error;
    const more = `the same read is also reached by ${also.join(", ")}`;
    return {
      ...error,
      helpText:
        error.helpText === undefined ? more : `${error.helpText}; ${more}`,
    };
  }
}

export default ReadCauses;
