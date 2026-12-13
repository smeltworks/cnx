/**
 * A direct store evaluates each operand once (ADR-007, ADR-072 Part 2,
 * review of #2604).
 *
 * `BitAccessAnalyzer` exempts a bit write of a member stored without a read
 * (`wo`, `w1s`, `w1c`, `w0c`) from E0890's evaluate-once restriction, on the
 * promise that its store names each subscript and the value once, where a
 * read-modify-write names them twice. This holds the promise: each form of
 * the store is run (`RegisterStoreProgram`) with an index, a width and a
 * value that count their calls, on every such mode. A `w0c` range once named
 * its runtime width's mask twice, and called `nextWidth()` twice.
 */
import { describe, expect, it } from "vitest";
import RegisterStoreProgram from "./RegisterStoreProgram";

/** Each mode stored without a read, and the members of it the forms write */
const MODES = [
  ["w0c", "zeroToClear", "ZERO_TO_CLEAR"],
  ["w1c", "oneToClear", "ONE_TO_CLEAR"],
  ["w1s", "oneToSet", "ONE_TO_SET"],
  ["wo", "writeOnly", "WRITE_ONLY"],
] as const;

/**
 * Each form: its name, its statement on a member, and how many times it
 * calls the width, the index and the value
 */
const FORMS = [
  [
    "Range",
    (member: string) => `B.${member}[nextIndex(), nextWidth()] <- nextValue();`,
    "1 1 1",
  ],
  [
    "NarrowerSource",
    (member: string) => `B.${member}[nextIndex(), nextWidth()] <- v[0, 3];`,
    "1 1 0",
  ],
  [
    "Bit",
    (member: string) => `B.${member}[nextIndex()] <- nextFlag();`,
    "0 1 1",
  ],
  [
    "Field",
    (member: string) => `B.${member}_FLAGS.ERR <- nextValue();`,
    "0 0 1",
  ],
] as const;

const SOURCE = [
  "bitmap32 Flags { A, B, ERR[8], Reserved[22] }",
  "register Blk {",
  ...MODES.flatMap(([mode, , member], index) => [
    `    0x${(index * 8).toString(16)} ${mode} u32 ${member},`,
    `    0x${(index * 8 + 4).toString(16)} ${mode} Flags ${member}_FLAGS,`,
  ]),
  "}",
  "Blk B(0x40000000);",
  "mut u32 widthCalls <- 0;",
  "mut u32 indexCalls <- 0;",
  "mut u32 valueCalls <- 0;",
  "u8 nextWidth() { widthCalls +<- 1; return 4; }",
  "u8 nextIndex() { indexCalls +<- 1; return 2; }",
  "u8 nextValue() { valueCalls +<- 1; return 5; }",
  "bool nextFlag() { valueCalls +<- 1; return true; }",
  ...MODES.flatMap(([, name, member]) =>
    FORMS.map(
      ([form, statement]) =>
        `void ${name}${form}(u8 v) { ${statement(member)} }`,
    ),
  ),
].join("\n");

/** Each case: the function, and its width, index and value calls */
const CASES = MODES.flatMap(([, name]) =>
  FORMS.map(([form, , calls]) => [`${name}${form}`, calls] as const),
);

describe("a direct store evaluates each operand once", () => {
  it.skipIf(RegisterStoreProgram.skipped)(
    "calls a runtime width, index and value once, on every mode stored without a read",
    async () => {
      const read = await RegisterStoreProgram.run(
        SOURCE,
        CASES.map(
          ([call]) =>
            `widthCalls = 0U; indexCalls = 0U; valueCalls = 0U; ${call}(0xF3U); ` +
            `printf("${call} %u %u %u\\n", (unsigned)widthCalls, (unsigned)indexCalls, (unsigned)valueCalls);`,
        ),
      );
      expect(read).toEqual(CASES.map(([call, calls]) => `${call} ${calls}`));
    },
  );
});
