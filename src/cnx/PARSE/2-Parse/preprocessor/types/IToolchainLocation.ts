/**
 * Where a compiler named by its bare name was found: `path`, the one found,
 * or null; and every one found, which is more than one only when the name is
 * not on the PATH and more than one build tool's folder holds it, and so none
 * was chosen.
 */
interface IToolchainLocation {
  readonly path: string | null;
  readonly found: readonly string[];
}

export default IToolchainLocation;
