import { extname } from "node:path";

/**
 * What kind of file a run's entry is
 */
class InputExpansion {
  private static readonly CPP_EXTENSIONS = [
    ".c",
    ".cpp",
    ".cc",
    ".cxx",
    ".c++",
  ];
  /**
   * Check if a file is a C/C++ entry point
   *
   * @param path - File path to check
   * @returns true if the file has a C/C++ extension
   */
  static isCppEntryPoint(path: string): boolean {
    const ext = extname(path);
    return InputExpansion.CPP_EXTENSIONS.includes(ext);
  }
}

export default InputExpansion;
