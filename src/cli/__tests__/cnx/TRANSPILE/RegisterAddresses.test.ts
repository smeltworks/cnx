/**
 * #2022: a register member's address is decided once, by 1.4, as the
 * instance's whole base plus the member's offset. 2.2 plans a write-only
 * byte store at that address plus the range's start, and 2.1's range check
 * reads the same address. This runs the whole transpile, so it fails if a
 * pass stops reading the address 1.4 settled or adds the parts again.
 */
import { describe, it, expect } from "vitest";
import Transpiler from "../../../Transpiler";
import NodeFileSystem from "../../../../cnx/PARSE/1-Discover/NodeFileSystem";

async function transpile(
  lines: readonly string[],
): Promise<{ code: string; codes: string[] }> {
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
    codes: result.errors.flatMap((e) => /E\d{4}/.exec(e.message) ?? []),
  };
}

describe("a register member's address is 1.4's, read whole (#2022)", () => {
  it("plans a write-only store at the member's address plus the range's start", async () => {
    // 0x40000010 | 0x0C is 0x4000001C taken whole; TX is 8 bytes past it
    const found = await transpile([
      "register Port {",
      "    0x04 rw u32 DATA,",
      "    0x08 wo u32 TX,",
      "}",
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

  it("checks a member's range at that address, and skips a member with no address to check", async () => {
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
