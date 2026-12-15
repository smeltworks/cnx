import type IFolderCompiler from "./IFolderCompiler";

/**
 * Where a compiler was found: `path`, the one cnx uses, or null. A bare name
 * not on the PATH is looked for in build tools' folders, and when more than
 * one holds it none is chosen: `unchosen` lists each, and is otherwise empty.
 */
interface IToolchainLocation {
  readonly path: string | null;
  readonly unchosen: readonly IFolderCompiler[];
}

export default IToolchainLocation;
