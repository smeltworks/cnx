/**
 * ADR-072 Part 2 (#2588, review of #2604): a `w0c` multi-bit write, executed.
 *
 * A fixture pins a register store's C; this runs it (`RegisterStoreProgram`)
 * and reads the bits back. It is the check that caught a source narrower than
 * its field storing the bits it does not have: `RAW[0, 8] <- v[0, 4]` with
 * v = 0xF3 stored 0xF3, where 2.2 plans the value masked at its own width
 * (#2483) and the field must read 0x03.
 */
import { describe, expect, it } from "vitest";
import RegisterStoreProgram from "./RegisterStoreProgram";

const SOURCE = `
bitmap32 WideStatus { A, B, ERR[8], Reserved[22] }
register Blk {
    0x00 w0c u32 RAW,
    0x04 w0c u32 RAW2,
    0x08 w0c WideStatus WIDE,
    0x0C w0c u16 HALF,
    0x10 w0c u8 BYTE,
}
Blk B(0x40000000);
void narrowRange(u8 v) { B.RAW[0, 8] <- v[0, 4]; }
void narrowOffsetRange(u8 v) { B.RAW2[4, 8] <- v[2, 3]; }
void narrowField(u8 v) { B.WIDE.ERR <- v[0, 4]; }
void wholeWidth(u8 v) { B.HALF[4, 8] <- v; }
void constantField() { B.WIDE.ERR <- 0x5A; }
void runtimeWidth(u8 v, u8 width) { B.RAW[4, width] <- v; }
void runtimeNarrowWidth(u8 v, u8 width) { B.RAW2[4, width] <- v[0, 4]; }
void byteConstant(u8 width) { B.BYTE[0, width] <- 0x7F; }
void byteValue(u8 v, u8 width) { B.BYTE[2, width] <- v; }
void halfConstant(u8 width) { B.HALF[0, width] <- 0x7F; }
void halfSigned(i8 s, u8 width) { B.HALF[4, width] <- s; }
`;

/** Each case: the call, the member it writes, and the member it must hold */
const CASES = [
  ["narrowRange(0xF3)", "B__RAW", "0xFFFFFF03"],
  ["narrowOffsetRange(0xF3)", "B__RAW2", "0xFFFFF04F"],
  ["narrowField(0xF3)", "B__WIDE", "0xFFFFFC0F"],
  ["wholeWidth(0xA5)", "B__HALF", "0xFA5F"],
  ["constantField()", "B__WIDE", "0xFFFFFD6B"],
  ["runtimeWidth(0xA5, 8)", "B__RAW", "0xFFFFFA5F"],
  ["runtimeNarrowWidth(0xF3, 8)", "B__RAW2", "0xFFFFF03F"],
  // Members narrower than int, over a width known only at run time (#2630)
  ["byteConstant(8)", "B__BYTE", "0x7F"],
  ["byteValue(0x05, 4)", "B__BYTE", "0xD7"],
  ["halfConstant(8)", "B__HALF", "0xFF7F"],
  ["halfSigned(-1, 8)", "B__HALF", "0xFFFF"],
] as const;

describe("w0c multi-bit writes, executed (ADR-072 Part 2)", () => {
  it.skipIf(RegisterStoreProgram.skipped)(
    "writes each field's value and 1 in every other bit",
    async () => {
      const read = await RegisterStoreProgram.run(
        SOURCE,
        CASES.map(
          ([call, member]) =>
            `${call}; printf("%llX\\n", (unsigned long long)${member});`,
        ),
      );
      expect(read).toEqual(
        CASES.map(([, , expected]) => expected.replace(/^0x/, "")),
      );
    },
  );
});
