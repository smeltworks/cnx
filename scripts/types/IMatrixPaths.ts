/**
 * #2655: where the scope-context matrix gate reads from. The CLI passes the
 * repository's; a test passes a temporary tree.
 */
interface IMatrixPaths {
  /** The directory of the `adr-NNN-*.md` files */
  readonly decisionsDir: string;
  /** docs/error-codes.md */
  readonly registryPath: string;
  /** The fixtures' directory; when it does not exist, no fixture is read */
  readonly testsDir: string;
  /** Include search paths for the fixtures' transpilation */
  readonly searchPaths: readonly string[];
  /** docs/scope-context-matrix.md: the document rendered from what is read */
  readonly reportPath: string;
}

export default IMatrixPaths;
