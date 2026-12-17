import type IJudgedEntry from "./IJudgedEntry";
import type ITranspileError from "../../../types/ITranspileError";

/**
 * ADR-010, E0974: the compilers a run names, judged before any is run. The
 * run's compiler as it is spelled, for messages, and the file it is, which
 * is the one run; each entry as it is run, in the database's order; and the
 * first entry cnx will not run, which stops the run
 */
interface IJudgedDatabase {
  readonly compiler: string | null;
  /** Null when no file, or more than one build tool's, was found for it */
  readonly compilerPath: string | null;
  readonly entries: readonly IJudgedEntry[];
  readonly refusal: ITranspileError | null;
}

export default IJudgedDatabase;
