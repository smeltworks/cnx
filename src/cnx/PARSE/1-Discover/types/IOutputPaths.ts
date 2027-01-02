/**
 * Where one cnx file's output goes, as 1.1 Discover names it (#1991). The
 * passes carry it to 3.1 Write, which writes there and decides nothing.
 */
interface IOutputPaths {
  /**
   * How the `.c`/`.cpp` names its own header: relative to where it is written
   * (#2272/#1473), the header's basename in a source run
   */
  readonly selfInclude: string;
  /** The generated `.c`/`.cpp` */
  readonly source: string;
  /** The generated `.h`/`.hpp` */
  readonly header: string;
  /**
   * The tree `source` belongs to: 3.1 follows no symbolic link between it and
   * `source` that leads outside it (#2861)
   */
  readonly sourceTree: string;
  /** As `sourceTree`, for `header` */
  readonly headerTree: string;
  /**
   * #2151: why the run may not write `source`, and why not `header`, as coded
   * error text; empty when it may. Only a file written outside the run's own
   * places has any: a file cnx did not generate is already there (E0985), or
   * the config of the project that holds the source names a directory
   * outside that project (E0986). A clean removes no file that has one.
   */
  readonly refusals: {
    readonly source: readonly string[];
    readonly header: readonly string[];
  };
  /**
   * Whether a file is at `source`, and at `header`, that does not carry the
   * line cnx writes at the top of what it generates. Decided here once: it is
   * what E0985 refuses outside the run's own places, and a clean leaves such
   * a file wherever it is.
   */
  readonly notGenerated: {
    readonly source: boolean;
    readonly header: boolean;
  };
}

export default IOutputPaths;
