/** One diagnostic, as the CLI printed it. */
interface ICliDiagnostic {
  readonly line: number;
  readonly column: number;
  /** Every line of it, each as it was indented */
  readonly message: string;
  /** The file it was reported in, when the CLI named one */
  readonly file?: string;
}

export default ICliDiagnostic;
