import type IFolderCompiler from "./IFolderCompiler";

/**
 * Where a compiler was found: `path`, the one cnx uses, or null; and each
 * build tool's folder that holds it, which is looked in only when the name is
 * a bare one not on the PATH. More than one there, and none is chosen.
 */
interface IToolchainLocation {
  readonly path: string | null;
  readonly inFolders: readonly IFolderCompiler[];
}

export default IToolchainLocation;
