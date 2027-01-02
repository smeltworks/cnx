/**
 * #2056: one file a run writes, as 1.1 named it
 */
interface INamedOutput {
  /** Where it is written */
  readonly path: string;
  /** The tree it belongs to: no symbolic link out of it is followed (#2861) */
  readonly tree: string;
  /** Why the run may not replace what is there, as coded error text; empty when it may (#2151) */
  readonly refusals: readonly string[];
  /** Whether a file is there that does not say cnx generated it: a clean leaves it */
  readonly notGenerated: boolean;
}

export default INamedOutput;
