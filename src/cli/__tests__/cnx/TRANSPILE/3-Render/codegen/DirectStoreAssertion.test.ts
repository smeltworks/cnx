/**
 * #1322 / review of #2604: 2.3's assertion that a register member stored
 * without a read is never written the value its hardware ignores. E0872
 * reports that write in pass 2.1; the assertion holds 2.3 to the same answer
 * (`RegisterAccessMode.isIgnoredValue`) on every form of the store. A
 * byte-aligned range of a `wo` member is written through the narrower memory
 * access 2.2 planned (#187), and that form once returned before the
 * assertion ran, so with the analyzer silenced it emitted the ignored write.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import Transpiler from "../../../../../Transpiler";
import MockFileSystem from "../../../../MockFileSystem";
import RegisterAccessAnalyzer from "../../../../../../cnx/TRANSPILE/1-Analyze/RegisterAccessAnalyzer";

const SOURCE = `#pragma target cortex-m7
register Blk { 0x00 wo u32 DR, }
Blk B(0x40000000);
void main() { B.DR[8, 8] <- 0x00; }
`;

describe("the direct store's assertion (E0872, #1322)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  const transpile = async () =>
    (
      await new Transpiler(
        { input: "", outDir: "", noCache: true },
        new MockFileSystem(),
      ).transpile({ kind: "source", source: SOURCE })
    ).files[0];

  it("is E0872 while pass 2.1 reports it", async () => {
    const result = await transpile();
    expect(result.success).toBe(false);
    expect(JSON.stringify(result.errors)).toContain("E0872");
  });

  it("holds the narrower memory access to it when 2.1 is silenced", async () => {
    vi.spyOn(RegisterAccessAnalyzer.prototype, "analyze").mockReturnValue([]);
    const result = await transpile();
    expect(result.success).toBe(false);
    expect(JSON.stringify(result.errors)).toContain("E0872 rejects");
    expect(result.code ?? "").not.toContain("volatile uint8_t");
  });
});
