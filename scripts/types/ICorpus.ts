/** The generated files that a run of `validate:c` is over. */
interface ICorpus {
  /**
   * The folder they are in, at any depth. Its `include/` is on the include path
   * of every file.
   */
  readonly dir: string;
  /** Where MISRA's clean results are kept from one run to the next. */
  readonly misraResults: string;
}

export default ICorpus;
