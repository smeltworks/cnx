import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import type ITargetDescription from "../../src/cnx/types/ITargetDescription";
import TargetMatrix from "../TargetMatrix";
import type ICheckReport from "../types/ICheckReport";
import type IGeneratedFile from "../types/IGeneratedFile";
import type IProcessRunner from "../types/IProcessRunner";
import type IToolFailure from "../types/IToolFailure";
import CheckReport from "./CheckReport";
import ClangTidy from "./ClangTidy";

/**
 * A check of clang-tidy itself, on every run. That it is silent about a file
 * says something only if it speaks up about a wrong one. It did not, so every
 * file passed (#1811).
 *
 * For each target and language in use it reads two files, the way it reads a
 * generated one. The first states what the target catalog says of the target,
 * and passes only if clang compiles for that target. The second is wrong about
 * the width of `int`, and has to be reported.
 */
class ClangTidyControl {
  /** @param files - the generated files clang-tidy is about to read */
  static async run(
    runner: IProcessRunner,
    files: readonly IGeneratedFile[],
    includeDir: string,
  ): Promise<ICheckReport> {
    // Two files of one target and language are the same to it
    const kinds = new Map(
      files.map((file) => [`${file.compiler.row.name} ${file.language}`, file]),
    );
    const failures = await Promise.all(
      [...kinds.values()].map((kind) =>
        ClangTidyControl.failuresFor(runner, kind, includeDir),
      ),
    );
    return CheckReport.failed(failures.flat());
  }

  private static async failuresFor(
    runner: IProcessRunner,
    kind: IGeneratedFile,
    includeDir: string,
  ): Promise<IToolFailure[]> {
    const { row } = kind.compiler;
    const dir = mkdtempSync(join(tmpdir(), "cnx-clang-tidy-control-"));
    const read = (name: string, facts: ITargetDescription) => {
      const path = join(dir, `${name}.${kind.language}`);
      writeFileSync(path, TargetMatrix.modelProbeSource(facts), "utf-8");
      const file = { ...kind, path, transpileOnly: false };
      return ClangTidy.run(runner, file, includeDir);
    };
    try {
      const [right, wrong] = await Promise.all([
        read("right", row),
        read("wrong", { ...row, int_bits: row.int_bits + 1 }),
      ]);
      const messages = right.failures.map(
        (failure) =>
          `clang does not agree with the target catalog:\n${failure.message}`,
      );
      if (wrong.failures.length === 0) {
        messages.push(
          "clang-tidy reported no error in a file that has one, so its silence about the other files says nothing",
        );
      }
      const language = kind.language === "c" ? "C" : "C++";
      const file = `control for ${TargetMatrix.cellName(row)}, ${language}`;
      return messages.map((message) => ({ tool: "clang-tidy", file, message }));
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }
}

export default ClangTidyControl;
