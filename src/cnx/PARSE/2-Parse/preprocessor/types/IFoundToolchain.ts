import type IToolchain from "./IToolchain";
import type IFolderCompiler from "../../../../types/IFolderCompiler";

/**
 * What looking for a compiler found: its toolchain, or null; and, when a bare
 * name is in more than one build tool's folder and so none was chosen, each
 * one, else empty
 */
interface IFoundToolchain {
  readonly toolchain: IToolchain | null;
  readonly unchosen: readonly IFolderCompiler[];
}

export default IFoundToolchain;
