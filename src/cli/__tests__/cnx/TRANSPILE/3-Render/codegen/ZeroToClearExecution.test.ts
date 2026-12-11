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
    0x18 w0c u64 LONG,
    0x20 rw u16 PLAIN,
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
void byteComposite(u8 a, u8 b) { B.BYTE[2, 4] <- a ^ b; }
void longHigh(u32 v, u8 width) { B.LONG[36, width] <- v; }
void longWide(u64 v, u8 width) { B.LONG[0, width] <- v; }
void shiftStored(u8 a) { B.HALF[0, 12] <- a << 2; }
void shiftPlain(u8 a) { B.PLAIN[0, 12] <- a << 2; }
void signedStored(i8 a, i8 b) { B.HALF[0, 12] <- a ^ b; }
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
  // Members narrower than int, over a width known only at run time (#2630).
  // Their bits are right with the old storage-width cast too: what fails
  // without the fix is the build, under -Wsign-conversion, which
  // `RegisterStoreProgram` passes. That flag is this check's only guard.
  ["byteConstant(8)", "B__BYTE", "0x7F"],
  ["byteValue(0x05, 4)", "B__BYTE", "0xD7"],
  ["halfConstant(8)", "B__HALF", "0xFF7F"],
  ["halfSigned(-3, 8)", "B__HALF", "0xFFDF"],
  // A composite u8 value, converted to the member's type before it is
  // widened (MISRA C:2012 Rule 10.8)
  ["byteComposite(0x0F, 0x0A)", "B__BYTE", "0xD7"],
  // A u64 field above bit 32
  ["longHigh(0x5, 4)", "B__LONG", "0xFFFFFF5FFFFFFFFF"],
  // A u64 value with bits above 32: an operand cut to uint32_t loses them
  ["longWide(0x500000000, 36)", "B__LONG", "0xFFFFFFF500000000"],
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

  // A composite value stores the bits an `rw` store gives it: `a << 2` with
  // a = 0xFF is 0x3FC in C's `int`, and a signed `a ^ b` sign-extends.
  // Converting the value to its own type before the widening lost both
  // (0x0FC, 0x0FD); TODO #1754 widens the leaves instead. The rw store of the
  // signed `a ^ b` masks a signed operand (#2629), which this program's
  // -Wsign-conversion rejects, so its bits, 0xFFD, are the ones that store
  // gives when built without the flag
  it.skipIf(RegisterStoreProgram.skipped)(
    "stores a composite value's bits as an rw store does",
    async () => {
      const read = await RegisterStoreProgram.run(SOURCE, [
        "shiftStored(0xFF); shiftPlain(0xFF);",
        'printf("%X %X\\n", (unsigned)(B__HALF & 0xFFFU), (unsigned)(B__PLAIN & 0xFFFU));',
        "signedStored(-3, 0);",
        'printf("%X\\n", (unsigned)(B__HALF & 0xFFFU));',
      ]);
      expect(read).toEqual(["3FC 3FC", "FFD"]);
    },
  );
});
