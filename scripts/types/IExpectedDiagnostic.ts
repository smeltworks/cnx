/** One diagnostic of a fixture's `.expected.error`. */
interface IExpectedDiagnostic {
  /** The file it is in, from the repository root, or null for the fixture */
  readonly file: string | null;
  readonly line: number;
  readonly column: number;
  /** The code it carries, or `DiagnosticManifest.UNCODED` when it has none */
  readonly codes: readonly string[];
}

export default IExpectedDiagnostic;
