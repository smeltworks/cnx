import { join } from "node:path";
import { buildSync } from "esbuild";

import IIncludeClosure from "../types/IIncludeClosure";
import SourceModule from "../utils/SourceModule";
import ContentHash from "./ContentHash";
import CppcheckInstall from "./CppcheckInstall";

/** Names everything that decides one file's MISRA result, as one hash. */
class MisraKey {
  /**
   * What all files share: the installed cppcheck, and the code that judges its
   * findings. Null when the install cannot be read, and then no result can be
   * remembered.
   */
  static shared(): string | null {
    const install = CppcheckInstall.fingerprint(process.cwd());
    return install === null
      ? null
      : ContentHash.of(
          JSON.stringify([
            install,
            MisraKey.codeOf(
              join(SourceModule.rootDir, "scripts/validate-c/MisraAnalysis.ts"),
            ),
          ]),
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
   * A module and all it imports, as one text. The bundler finds the imports,
   * so there is no list of files here to forget one in. Comments are left out:
   * they decide nothing.
   */
  static codeOf(module: string): string {
    const result = buildSync({
      entryPoints: [module],
      absWorkingDir: SourceModule.rootDir,
      bundle: true,
      write: false,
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
