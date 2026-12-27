import type ICliDiagnostic from "../types/ICliDiagnostic";

/**
 * `Error: /path/file.cnx:line:column message`. #1582 review: the path is
 * CAPTURED, not merely matched. A diagnostic reported in an included file used
 * to render as a bare `line:col`, which resolves against the ENTRY -- so a
 * cross-file snapshot pointed at a real line in the wrong file. `11:4` meant a
 * comment in one fixture and `return 0;` in its order-swapped twin.
 */
const WITH_PATH = /^(?:Error|Warning):\s*([^:]+):(\d+):(\d+)\s+(.+)$/;

/** One with no path in front of it, which is the entry's own */
const WITHOUT_PATH = /^(?:Error:\s*)?(\d+):(\d+)\s+(.+)$/;

/** Reads the diagnostics back out of what the CLI printed on stderr. */
class CliDiagnostics {
  /**
   * An indented line continues the message before it, whether or not that one
   * names its file (#1319: the lines after a message without a path used to be
   * dropped, in silence).
   */
  static of(stderr: string): ICliDiagnostic[] {
    const diagnostics: ICliDiagnostic[] = [];
    for (const line of stderr.split("\n")) {
      if (line.trim() === "") continue;
      const begun = CliDiagnostics.begunOn(line);
      const last = diagnostics.at(-1);
      if (begun !== null) {
        diagnostics.push(begun);
      } else if (last !== undefined && /^\s/.test(line)) {
        const message = `${last.message}\n${line}`;
        diagnostics[diagnostics.length - 1] = { ...last, message };
      }
    }
    return diagnostics;
  }

  private static begunOn(line: string): ICliDiagnostic | null {
    const named = WITH_PATH.exec(line);
    if (named) {
      const [, file, at, column, message] = named;
      return { line: Number(at), column: Number(column), message, file };
    }
    const bare = WITHOUT_PATH.exec(line);
    if (bare) {
      const [, at, column, message] = bare;
      return { line: Number(at), column: Number(column), message };
    }
    return null;
  }
}

export default CliDiagnostics;
