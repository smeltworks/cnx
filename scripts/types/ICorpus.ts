import type IWrittenFile from "./IWrittenFile";

/** The generated files that a run of `validate:c` is over. */
interface ICorpus {
  /** The folder of the headers that any test may include, which every file gets */
  readonly includeDir: string;
  /** The `.c` and `.cpp` files that the tests' last run generated for the tests */
  readonly generated: readonly IWrittenFile[];
  /** Where MISRA's clean results are kept from one run to the next. */
  readonly misraResults: string;
}

export default ICorpus;
