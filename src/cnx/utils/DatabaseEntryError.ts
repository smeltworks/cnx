import CodedErrorText from "./CodedErrorText";
import { dirname, isAbsolute, relative } from "node:path";
import type ITranspileError from "../types/ITranspileError";

/** What each code says cnx does not do with an entry */
const LEADS = {
  E0974: "cnx will not run",
  E0975: "cnx cannot read",
} as const;

/**
 * ADR-010: an error at one entry of the compile database, reported at the
 * line and column its entry starts: E0974, an entry cnx will not run, and
 * E0975, one it cannot read. 1.1 and 1.2 report them, one sentence shape.
 */
class DatabaseEntryError {
  /**
   * `file`, a file the compile database lists, as an error spells it: from
   * the database's directory, so it reads the same wherever the project
   * sits, or whole where it is outside that directory
   */
  static fileOf(databasePath: string | null, file: string): string {
    if (databasePath === null) return file;
    const spelled = relative(dirname(databasePath), file);
    return spelled.startsWith("..") || isAbsolute(spelled) ? file : spelled;
  }

  /** E0975's help, whichever pass finds the entry it cannot read */
  static readonly UNREADABLE_HELP =
    "cnx reads every file a compile database lists as the build compiles it, so one it cannot read stops the run (ADR-010). Make the entry compile as it is written, or have the build write the database again.";

  static of(
    code: keyof typeof LEADS,
    databasePath: string | null,
    at: {
      readonly entry: number;
      readonly line: number;
      readonly column: number;
    },
    what: string,
    help: string,
  ): ITranspileError {
    return {
      // An entry is only ever read from a database file
      sourcePath: databasePath ?? "compile_commands.json",
      line: at.line,
      column: at.column,
      message: CodedErrorText.of(
        code,
        `${LEADS[code]} entry ${at.entry} of this compile database: ${what}`,
      ),
      helpText: help,
      severity: "error",
    };
  }
}

export default DatabaseEntryError;
