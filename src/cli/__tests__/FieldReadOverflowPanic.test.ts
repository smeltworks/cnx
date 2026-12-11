/**
 * #2618: under `--debug` an overflow panics (ADR-044), and arithmetic on a
 * bitmap field read is arithmetic on a `u8` operand (ADR-034), so it panics
 * too. The field read was plain C, so `p.HI + 250` with HI at 15 stored 9 and
 * the debug build ran on.
 *
 * The fixture harness has no `--debug` mode, so this compiles the generated C
 * with the host's gcc and runs it. The control is the same program on a sum
 * that does not overflow: it must exit 0, so the assertion cannot pass by a
 * program that always aborts.
 */
import { describe, it, expect } from "vitest";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { execFileSync, spawnSync } from "node:child_process";
import { join } from "node:path";
import { tmpdir } from "node:os";

import Transpiler from "../Transpiler";
import NodeFileSystem from "../../cnx/PARSE/1-Discover/NodeFileSystem";

/** A program that stores `p.HI + addend` with HI at 15, from a parameter */
function program(addend: number): string {
  return (
    "bitmap8 Nibbles {\n    LO[4],\n    HI[4]\n}\n\n" +
    "mut Nibbles nibbles;\n\n" +
    `u8 add(Nibbles p) {\n    u8 r <- p.HI + ${addend};\n    return r;\n}\n\n` +
    "i32 main() {\n    nibbles.HI <- 15;\n" +
    "    u8 sum <- add(nibbles);\n" +
    "    if (sum != 255) {\n        return 1;\n    }\n    return 0;\n}\n"
  );
}

/** Transpiles `source` under `--debug`, compiles it with gcc, and runs it */
async function runDebug(
  source: string,
): Promise<{ status: number | null; stderr: string }> {
  const directory = mkdtempSync(join(tmpdir(), "cnx-2618-"));
  try {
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
    execFileSync("gcc", [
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

describe("a bitmap field read in arithmetic under --debug (#2618)", () => {
  it("panics when the sum overflows its u8", async () => {
    const run = await runDebug(program(250));
    expect(run.stderr).toContain("PANIC: Integer overflow in u8 addition");
    expect(run.status).not.toBe(0);
  });

  it("control: runs to completion when the sum fits", async () => {
    const run = await runDebug(program(240));
    expect(run.stderr).toBe("");
    expect(run.status).toBe(0);
  });
});
