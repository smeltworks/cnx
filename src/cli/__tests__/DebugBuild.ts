/**
 * ADR-044: under `--debug` an overflow panics. The fixture harness has no
 * `--debug` mode, so a test of a panic transpiles its program here, compiles
 * the generated C with the host's gcc, and runs it (#2618, #2617).
 */
import { expect } from "vitest";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { execFileSync, spawnSync } from "node:child_process";
import { join } from "node:path";
import { tmpdir } from "node:os";

import Transpiler from "../Transpiler";
import NodeFileSystem from "../../cnx/PARSE/1-Discover/NodeFileSystem";
import ToolchainDetector from "../../cnx/PARSE/2-Parse/preprocessor/ToolchainDetector";
import invariant from "../../cnx/utils/invariant";

/** The host's gcc, by its full path, so no call looks it up on PATH */
const GCC = ToolchainDetector.find("gcc", NodeFileSystem.instance).toolchain;

class DebugBuild {
  /**
   * Transpiles `source` under `--debug` beside `headers` (file name to C
   * text, which `source` may `#include`), compiles it, and runs it
   */
  static async run(
    source: string,
    headers: Readonly<Record<string, string>> = {},
  ): Promise<{ status: number | null; stderr: string }> {
    const directory = mkdtempSync(join(tmpdir(), "cnx-debug-"));
    try {
      for (const [name, text] of Object.entries(headers)) {
        writeFileSync(join(directory, name), text);
      }
      const result = await new Transpiler(
        {
          input: "",
          outDir: "",
          noCache: true,
          target: "host",
          debugMode: true,
        },
        NodeFileSystem.instance,
      ).transpile({
        kind: "source",
        source,
        sourcePath: join(directory, "main.cnx"),
      });
      expect(result.errors.map((e) => e.message)).toEqual([]);
      const file = result.files[0];
      writeFileSync(join(directory, "main.c"), file?.code ?? "");
      writeFileSync(join(directory, "main.h"), file?.headerCode ?? "");
      const binary = join(directory, "main");
      invariant(GCC !== null, "a debug build needs the host's gcc");
      execFileSync(GCC.cc, [
        "-std=c99",
        "-Werror",
        "-I",
        directory,
        join(directory, "main.c"),
        "-o",
        binary,
      ]);
      const run = spawnSync(binary, { encoding: "utf8" });
      return { status: run.status, stderr: run.stderr };
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  }
}

export default DebugBuild;
