import type IWrittenFile from "./IWrittenFile";

/** The generated files that a run of `validate:c` is over. */
interface ICorpus {
  /** The folder of the tests. Its `include/` is on the include path of every file. */
  readonly dir: string;
  /** The `.c` and `.cpp` files that the tests' last run generated for the tests */
  readonly generated: readonly IWrittenFile[];
  /** Where MISRA's clean results are kept from one run to the next. */
  readonly misraResults: string;
}

export default ICorpus;
