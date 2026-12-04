/**
 * #2022: a register member's address is decided once, by 1.4, as the
 * instance's whole base plus the member's offset. 2.2 plans a write-only
 * byte store at that address plus the range's start, and 2.1's range check
 * reads the same address. This runs the whole transpile, so it fails if a
 * pass stops reading the address 1.4 settled or adds the parts again.
 *
 * The expected addresses are not the transpiler's own output read back: each
 * is the base evaluated whole here, in BigInt, plus the offset. The ungrouped
 * reading the defect produced is computed beside it, and the case asserts the
 * two differ, so no case can pass because both readings happen to agree.
 */
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, describe, it, expect } from "vitest";

import Transpiler from "../../../Transpiler";
import NodeFileSystem from "../../../../cnx/PARSE/1-Discover/NodeFileSystem";

const PORT = [
  "register Port {",
  "    0x04 rw u32 DATA,",
  "    0x08 wo u32 TX,",
  "}",
];

/** How the transpiler spells an address: upper-case hexadecimal, unsigned. */
const spelled = (address: bigint): string =>
  `0x${address.toString(16).toUpperCase()}U`;

/** DATA's macro, and the store for `TX[8, 8]`: TX's offset plus one byte. */
const dataMacro = (instance: string, base: bigint): string =>
  `#define ${instance}__DATA (*(volatile uint32_t*)(${spelled(base + 0x04n)}))`;
const txByteStore = (base: bigint, value: number): string =>
  `*((volatile uint8_t*)(${spelled(base + 0x08n + 1n)})) = (${value}U);`;

async function transpile(
  lines: readonly string[],
): Promise<{ code: string; header: string; codes: string[] }> {
  const transpiler = new Transpiler(
    { input: "", outDir: "", noCache: true },
    NodeFileSystem.instance,
  );
  const result = await transpiler.transpile({
    kind: "source",
    source: ["#pragma target cortex-m7", ...lines, ""].join("\n"),
  });
  return {
    code: result.files[0]?.code ?? "",
    header: result.files[0]?.headerCode ?? "",
    codes: result.errors.flatMap((e) => /E\d{4}/.exec(e.message) ?? []),
  };
}

describe("a register member's address is 1.4's, read whole (#2022)", () => {
  // [operator, base as written, the base taken whole, DATA read ungrouped]
  it.each([
    ["|", "0x40000010 | 0x0C", 0x40000010n | 0x0cn, 0x40000010n | (0x0cn + 4n)],
    // Operands with a shared bit, so `^` and `|` name different bases
    ["^", "0x40000014 ^ 0x0C", 0x40000014n ^ 0x0cn, 0x40000014n ^ (0x0cn + 4n)],
    [
      "&",
      "0x40000013 & 0x4FFFFFF0",
      0x40000013n & 0x4ffffff0n,
      0x40000013n & (0x4ffffff0n + 4n),
    ],
    ["<<", "0x00010001 << 4", 0x00010001n << 4n, 0x00010001n << (4n + 4n)],
    [">>", "0x80000040 >> 1", 0x80000040n >> 1n, 0x80000040n >> (1n + 4n)],
  ])(
    "takes a base written with %s whole, in the macro and the store",
    async (_operator, written, base, ungroupedData) => {
      // The case discriminates: the defect's reading names another address
      expect(ungroupedData).not.toBe(base + 0x04n);

      const found = await transpile([
        ...PORT,
        `Port P(${written});`,
        "void main() {",
        "    P.DATA <- 1;",
        "    P.TX[8, 8] <- 2;",
        "}",
      ]);

      expect(found.codes).toEqual([]);
      expect(found.header).toContain(dataMacro("P", base));
      expect(found.code).toContain(txByteStore(base, 2));
    },
  );

  describe("an instance declared in an included file", () => {
    let project = "";

    afterEach(() => {
      rmSync(project, { recursive: true, force: true });
    });

    it("is written at its whole base from the file that includes it", async () => {
      project = mkdtempSync(join(tmpdir(), "register-addresses-"));
      writeFileSync(
        join(project, "ports.cnx"),
        [...PORT, "Port SHARED(0x40000110 | 0x0C);", ""].join("\n"),
      );
      const app = join(project, "app.cnx");
      writeFileSync(
        app,
        [
          "#pragma target cortex-m7",
          '#include "ports.cnx"',
          "void main() {",
          "    SHARED.DATA <- 1;",
          "    SHARED.TX[8, 8] <- 2;",
          "}",
          "",
        ].join("\n"),
      );
      const base = 0x40000110n | 0x0cn;
      expect(0x40000110n | (0x0cn + 4n)).not.toBe(base + 0x04n);

      const result = await new Transpiler(
        { input: app, outDir: project, noCache: true },
        NodeFileSystem.instance,
      ).transpile({ kind: "files" });
      const fileNamed = (name: string) =>
        result.files.find((file) => file.sourcePath.endsWith(name));

      expect(result.errors).toEqual([]);
      expect(fileNamed("ports.cnx")?.headerCode).toContain(
        dataMacro("SHARED", base),
      );
      expect(fileNamed("app.cnx")?.code).toContain(txByteStore(base, 2));
    });
  });

  it("plans a write-only store at the member's address plus the range's start", async () => {
    // 0x40000010 | 0x0C is 0x4000001C taken whole; TX is 8 bytes past it
    const found = await transpile([
      ...PORT,
      "Port P(0x40000010 | 0x0C);",
      "void main() {",
      "    P.TX[8, 8] <- 3;",
      "    P.TX[16, 16] <- 4;",
      "    P.TX[4, 8] <- 5;",
      "    P.DATA[8, 8] <- 6;",
      "}",
    ]);

    expect(found.codes).toEqual([]);
    expect(found.code).toContain("*((volatile uint8_t*)(0x40000025U)) = (3U);");
    expect(found.code).toContain(
      "*((volatile uint16_t*)(0x40000026U)) = (4U);",
    );
    // Controls: a range that does not start on a byte, and a member that is
    // not write-only, are no single store -- one store each, and only these two
    expect(found.code.match(/\*\(\(volatile uint\d+_t\*\)/g)).toHaveLength(2);
  });

  it("checks a member's range at that address, and skips a member whose offset is negative (E0932 reports it)", async () => {
    // DR's offset is negative (E0932), and that is the one thing reported
    // about it: its sum with the base, 0x100000000, is past the 32-bit range,
    // so a range check that did not skip it would add an E0931
    const found = await transpile([
      "i32 BACK <- -4;",
      "register Port {",
      "    BACK rw u32 DR,",
      "}",
      "Port P(0x100000004);",
      "void main() {",
      "    P.DR <- 1;",
      "}",
    ]);

    expect(found.codes).toEqual(["E0932"]);
  });

  it("reports a member whose address passes the target's range (control)", async () => {
    const found = await transpile([
      "register Port {",
      "    0x04 rw u32 OK,",
      "}",
      "Port P(0xFFFFFFFC);",
      "void main() {",
      "    P.OK <- 1;",
      "}",
    ]);

    expect(found.codes).toEqual(["E0931"]);
  });
});
