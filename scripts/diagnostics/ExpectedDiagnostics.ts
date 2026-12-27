import type IExpectedDiagnostic from "../types/IExpectedDiagnostic";
import DiagnosticManifest from "./DiagnosticManifest";

/** What a test's `.expected.error` says that cnx prints. */
class ExpectedDiagnostics {
  /**
   * Reads back what `CliDiagnostics.render` wrote: the diagnostics of an
   * `.expected.error`, in their order. The help under one has no position of
   * its own and is left out.
   */
  static read(snapshot: string): IExpectedDiagnostic[] {
    return snapshot.split("\n").flatMap((text) => {
      const start = /^(?:(\S+?):)?(\d+):(\d+)/.exec(text);
      if (start === null) return [];
      return [
        {
          file: start[1] ?? null,
          line: Number(start[2]),
          column: Number(start[3]),
          codes: DiagnosticManifest.named(DiagnosticManifest.parseCodes(text)),
        },
      ];
    });
  }
}

export default ExpectedDiagnostics;
