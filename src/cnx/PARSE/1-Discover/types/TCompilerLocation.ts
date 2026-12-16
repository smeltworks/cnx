import type IFolderCompiler from "../../../types/IFolderCompiler";

/**
 * Where a compiler a run names is: the file found, by a path as it is
 * spelled or a bare name along the PATH or in a build tool's folder; each
 * folder that holds a bare name the PATH does not, when there is more than
 * one, and so none is chosen; or nothing
 */
type TCompilerLocation =
  | { readonly kind: "found"; readonly path: string }
  | {
      readonly kind: "unchosen";
      readonly candidates: readonly IFolderCompiler[];
    }
  | { readonly kind: "missing" };

export default TCompilerLocation;
