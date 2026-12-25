import { join } from "node:path";
import { buildSync } from "esbuild";

import IIncludeClosure from "../types/IIncludeClosure";
import SourceModule from "../utils/SourceModule";
import ContentHash from "./ContentHash";
import CppcheckInstall from "./CppcheckInstall";

/**
 * The two ends of the code a remembered result comes from: what starts
 * cppcheck and reads how it ended, and what decides to remember the result.
 * Everything between them is imported by one of the two. A fault anywhere in
 * it could turn a failure into a clean result, so a fix there has to make the
 * results from before it stale.
 */
const ENTRY_MODULES = [
  "scripts/utils/ProcessPool.ts",
  "scripts/validate-c/MisraRun.ts",
];

/** Names everything that decides one file's MISRA result, as one hash. */
class MisraKey {
  /**
   * What all files share: the installed cppcheck, and the code that runs it
   * and decides which results to remember. Null when the install cannot be
   * read, and then no result can be remembered.
   */
  static shared(): string | null {
    const install = CppcheckInstall.fingerprint(process.cwd());
    return install === null
      ? null
      : ContentHash.of(
          JSON.stringify([install, MisraKey.codeOf(SourceModule.rootDir)]),
        );
  }

  /**
   * The key for one file.
   *
   * @param args - every argument cppcheck gets, the file and macros included
   */
  static of(
    shared: string,
    args: readonly string[],
    closure: IIncludeClosure,
  ): string {
    return ContentHash.of(JSON.stringify([shared, args, closure.digest]));
  }

  /**
   * The code a result comes from, as one text. The bundler follows the imports
   * of the entry modules. Comments are left out: they decide nothing.
   *
   * @param root - the repository whose code it is
   */
  static codeOf(root: string): string {
    const result = buildSync({
      entryPoints: ENTRY_MODULES.map((module) => join(root, module)),
      absWorkingDir: root,
      bundle: true,
      write: false,
      // Required for two entries, and nothing is written there
      outdir: root,
      format: "esm",
      platform: "node",
      packages: "external",
      minifyWhitespace: true,
      legalComments: "none",
    });
    return result.outputFiles.map((file) => file.text).join("\n");
  }
}

export default MisraKey;
