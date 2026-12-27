/** What a MISRA run over many files works with. */
interface IMisraRunOptions {
  /** The C files to check, in the order failures are reported in. */
  readonly files: readonly string[];
  /** Every argument cppcheck gets for a file. */
  readonly argsFor: (file: string) => readonly string[];
  /** The same for the file that cppcheck itself is checked with. */
  readonly argsForControl: (file: string) => readonly string[];
  /** Where the clean results are kept. */
  readonly storePath: string;
  /** `MisraKey.shared()`: null when no result can be remembered. */
  readonly sharedKey: string | null;
  /** Analyze every file, whatever is remembered. */
  readonly full: boolean;
}

export default IMisraRunOptions;
