/**
 * ADR-050: the IRQ wrappers' ARM arm is Cortex-M only. PRIMASK and `cpsid i`
 * exist on the M profile alone, so any other ARM core must reach the wrappers'
 * `#error` rather than the PRIMASK assembly, which its assembler rejects.
 *
 * Each compile assembles (`-c`), not `-fsyntax-only`: inline assembly is only
 * checked by the assembler, so a syntax-only compile accepts `MRS %0, primask`
 * on every core and this guard could not fail.
 */
import { describe, expect, it } from "vitest";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import InterruptMask from "../InterruptMask";

/** A translation unit that uses every wrapper, so each is assembled */
const SOURCE = [
  "#include <stdint.h>",
  ...InterruptMask.wrappers(),
  "uint32_t cnx_probe(void) {",
  "    uint32_t mask = __cnx_get_PRIMASK();",
  "    __cnx_disable_irq();",
  "    __cnx_set_PRIMASK(mask);",
  "    return mask;",
  "}",
  "",
].join("\n");

/** Compile and assemble SOURCE for one ARM core; returns the compiler's stderr and status */
function assembleFor(cpu: string): { status: number | null; stderr: string } {
  const dir = mkdtempSync(join(tmpdir(), "cnx-irq-"));
  try {
    const file = join(dir, "irq.c");
    writeFileSync(file, SOURCE);
    const result = spawnSync(
      "arm-none-eabi-gcc",
      [`-mcpu=${cpu}`, "-std=c99", "-O2", "-c", file, "-o", join(dir, "irq.o")],
      { encoding: "utf-8" },
    );
    return { status: result.status, stderr: result.stderr };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

describe("InterruptMask.wrappers ARM arm (ADR-050)", () => {
  it.each(["cortex-m0", "cortex-m0plus", "cortex-m4", "cortex-m7"])(
    "assembles the PRIMASK wrappers for %s",
    (cpu) => {
      const result = assembleFor(cpu);
      expect(result.stderr).toBe("");
      expect(result.status).toBe(0);
    },
  );

  it.each(["cortex-a7", "cortex-r5", "arm7tdmi"])(
    "stops %s at the wrappers' #error, not in the assembler",
    (cpu) => {
      const result = assembleFor(cpu);
      expect(result.status).not.toBe(0);
      expect(result.stderr).toContain(
        "the IRQ wrappers have no arm for this compiler",
      );
      expect(result.stderr).not.toContain("primask");
    },
  );
});
