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
   * #2151: of `source` and `header`, each where a file cnx did not generate
   * already is, as 1.1 read it. cnx replaces only what it generated.
   */
  readonly inTheWay: readonly string[];
}

export default IOutputPaths;
