import TargetMatrix from "../TargetMatrix";
import type IGeneratedFile from "../types/IGeneratedFile";

/**
 * Generated files for one target, in one language, with the same project
 * include folders are of one kind: a tool gets the same arguments for all of
 * them.
 */
class FileKinds {
  /** Split files by their kind. No kind is empty. */
  static split(
    files: readonly IGeneratedFile[],
  ): readonly (readonly IGeneratedFile[])[] {
    const kinds = new Map<string, IGeneratedFile[]>();
    for (const file of files) {
      const name = `${FileKinds.nameOf(file)}\0${file.includeDirs.join("\0")}`;
      const kind = kinds.get(name);
      if (kind === undefined) kinds.set(name, [file]);
      else kind.push(file);
    }
    return [...kinds.values()];
  }

  /** How a report names the kind of a file. */
  static nameOf(file: IGeneratedFile): string {
    const language = file.language === "c" ? "C" : "C++";
    return `${language} for ${TargetMatrix.cellName(file.compiler.row)}`;
  }
}

export default FileKinds;
