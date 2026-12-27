import { describe, expect, it } from "vitest";

import SliceAssignmentAnalyzer from "../../../../../cnx/TRANSPILE/1-Analyze/SliceAssignmentAnalyzer";
import headerTable from "./headerTable";
import testAnalysisContextFor from "./testAnalysisContextFor";

/**
 * #1322. ADR-007's slice rules -- E0858 (what may be sliced), E0859 (the span
 * must fold), E0860 (the span must fit), E0861 (the source must fit) --
 * replacing twelve `ArrayHandlers` throws that smuggled `${line}:0` through
 * their own message text.
 *
 * Every case below is decided from the parse tree and the lexical frames; a
 * const offset or length resolves through the program artifact, which
 * `tests/slice-assignment/` exercises end to end.
 */
const errors = (body: string) => {
  const { syntax, context } = testAnalysisContextFor(`void f() {\n${body}\n}`, {
    cppMode: false,
  });
  return new SliceAssignmentAnalyzer(context).analyze(syntax);
};

const codes = (body: string) => errors(body).map((e) => e.code);

describe("SliceAssignmentAnalyzer", () => {
  describe("E0858 -- what can be sliced at all", () => {
    // Each row is a different reason the buffer cannot be sliced, and the
    // `says` column is what distinguishes them -- asserting only the code
    // would let any one of these stand in for the others.
    it.each([
      {
        why: "more than one dimension",
        body: "    u8[4][8] grid;\n    grid[0, 4] <- 1;",
        says: "one-dimensional",
      },
      {
        why: "a float element, which would need type punning",
        body: "    f32[4] samples;\n    samples[0, 4] <- 1;",
        says: "'f32'",
      },
      {
        why: "a bool element, which has a width but no byte meaning",
        body: "    bool[4] flags;\n    flags[0, 2] <- 1;",
        says: "'bool'",
      },
      {
        why: "a dimension that does not fold -- reporting a bound would invent one",
        body: "    u8[BUFFER_SIZE] buf;\n    buf[0, 4] <- 1;",
        says: "Cannot determine the size",
      },
    ])("rejects $why", ({ body, says }) => {
      const [found] = errors(body);
      expect(found.code).toBe("E0858");
      expect(found.message).toContain(says);
    });

    // #2498: each of these reached codegen, an internal error or C that shifts
    // a pointer. What a C pointer points to has no size cnx can check
    it.each([
      "line",
      "outs[1]",
      "frame.raw",
      "frame.slots[1]",
      "held",
      "s.held",
    ])("rejects %s, a C pointer", (sliced) => {
      const header = [
        "typedef uint8_t *bytes_t;",
        "typedef struct { uint8_t *raw; uint8_t *slots[2]; uint8_t own[8]; } Frame;",
        "extern uint8_t *line;",
        "extern uint8_t *outs[2];",
        "extern Frame frame;",
      ].join("\n");
      const found = (target: string) => {
        const { syntax, context } = testAnalysisContextFor(
          `struct S { bytes_t held; }\nvoid f(mut bytes_t held, mut S s) {\n    ${target}[0, 4] <- 1;\n}`,
          { symbolTable: headerTable("c", header), cppMode: false },
        );
        return new SliceAssignmentAnalyzer(context)
          .analyze(syntax)
          .map((error) => `${error.code} ${error.message}`);
      };
      expect(found(sliced)).toEqual([
        `E0858 Cannot determine the size of '${sliced}' at compile time`,
      ]);
      // Control: the struct's array field has a size
      expect(found("frame.own")).toEqual([]);
    });

    it("names the working form when the buffer is multi-dimensional", () => {
      // The help is the actionable half and is specific to this row.
      const [found] = errors("    u8[4][8] grid;\n    grid[0, 4] <- 1;");
      expect(found.helpText).toContain("grid[index][offset, length]");
    });
  });

  describe("E0859 -- the span must fold at compile time", () => {
    it("rejects a runtime offset and a runtime length, at the right subscript", () => {
      const offset = errors(
        "    u8[8] buf;\n    mut u8 i <- 0;\n    buf[i, 4] <- 1;",
      );
      expect(offset.map((e) => e.code)).toEqual(["E0859"]);
      expect(offset[0].message).toContain("offset must be a compile-time");

      const length = errors(
        "    u8[8] buf;\n    mut u8 n <- 4;\n    buf[0, n] <- 1;",
      );
      expect(length.map((e) => e.code)).toEqual(["E0859"]);
      expect(length[0].message).toContain("length must be a compile-time");
    });
  });

  describe("E0860 -- the span must fit the buffer", () => {
    it("rejects a negative offset and a non-positive length", () => {
      expect(codes("    u8[8] buf;\n    buf[-1, 4] <- 1;")).toEqual(["E0860"]);
      expect(codes("    u8[8] buf;\n    buf[0, 0] <- 1;")).toEqual(["E0860"]);
    });

    it("requires the BYTE length to divide by the element size", () => {
      const [found] = errors("    u32[4] words;\n    words[0, 6] <- 1;");
      expect(found.code).toBe("E0860");
      expect(found.message).toContain("multiple of the element size (4 bytes)");
    });

    it("compares the span in ELEMENTS, not bytes", () => {
      // 8 bytes of u32 is two elements, so offset 3 of a 4-element buffer
      // overflows by one -- a byte comparison would have accepted it.
      const [found] = errors("    u32[4] words;\n    words[3, 8] <- 1;");
      expect(found.code).toBe("E0860");
      expect(found.message).toContain("= 5 exceeds buffer capacity(4)");
    });

    it("bounds a string's characters by its capacity, not its buffer", () => {
      // ADR-045: a `string<8>` holds 8 characters, at 0 to 7. Its buffer is
      // `char[9]`, and slot 8 is the terminator, which no write reaches.
      expect(codes('    string<8> s <- "";\n    s[7, 1] <- 1;')).toEqual([]);
      expect(codes('    string<8> s <- "";\n    s[8, 1] <- 1;')).toEqual([
        "E0860",
      ]);
    });
  });

  describe("E0861 -- the source must fit the slice", () => {
    it("rejects a literal too wide for the slice, unsigned or negative", () => {
      const high = errors("    u8[8] buf;\n    buf[0, 2] <- 65536;");
      expect(high.map((e) => e.code)).toEqual(["E0861"]);

      // #1085 review: guarding only the unsigned upper bound let a negative
      // literal of any magnitude through, silently truncated.
      const low = errors("    u8[8] buf;\n    buf[0, 2] <- -32769;");
      expect(low.map((e) => e.code)).toEqual(["E0861"]);
    });

    it("accepts a literal at each end of the two's-complement range", () => {
      expect(codes("    u8[8] buf;\n    buf[0, 2] <- 65535;")).toEqual([]);
      expect(codes("    u8[8] buf;\n    buf[0, 2] <- -32768;")).toEqual([]);
    });

    it("checks a read-only binding by its type's width, not its folded value", () => {
      // ADR-071 makes this binding read-only, so it folds to 0x11223344 -- a
      // value that fits 8 bytes. 2.2 still types it u32 (SliceSource), so the
      // 8-byte slice over-reads it; the check has to say so here, in 2.1.
      const [found] = errors(
        "    u8[16] buf;\n    u32 v <- 0x11223344;\n    buf[0, 8] <- v;",
      );
      expect(found.code).toBe("E0861");
      expect(found.message).toContain(
        "exceeds the source value width (4 bytes)",
      );
    });

    it("rejects a non-integer source value", () => {
      const [found] = errors(
        "    u8[8] buf;\n    f32 x <- 1.5;\n    buf[0, 4] <- x;",
      );
      expect(found.code).toBe("E0861");
      expect(found.message).toContain("must be an integer value");
    });

    it("rejects copying more bytes than the source holds", () => {
      const [found] = errors(
        "    u8[8] buf;\n    mut u16 small <- 1;\n    buf[0, 4] <- small;",
      );
      expect(found.code).toBe("E0861");
      expect(found.message).toContain("exceeds the source value width");
    });
  });

  it("stays silent on the forms ADR-007 allows", () => {
    // The control set: a whole-buffer index, a valid integer slice, a valid
    // string slice, and a source exactly as wide as the span. The last one was
    // written as `words[1, 8] <- wide` first, which E0861 correctly rejected --
    // a `u32` holds four bytes, not eight. The control caught the test.
    expect(
      codes(
        [
          "    u8[8] buf;",
          "    u32[4] words;",
          '    string<8> s <- "";',
          "    u32 wide <- 7;",
          "    buf[0] <- 1;",
          "    buf[2, 4] <- 9;",
          "    words[1, 4] <- wide;",
          "    s[0, 4] <- 65;",
        ].join("\n"),
      ),
    ).toEqual([]);
  });
});

// #1991: read off 1.2's syntax, so which sites are slices and where each
// report lands are asserted directly.
describe("SliceAssignmentAnalyzer -- sites and positions", () => {
  const where = (source: string) => {
    const { syntax, context } = testAnalysisContextFor(source, {
      cppMode: false,
    });
    return new SliceAssignmentAnalyzer(context)
      .analyze(syntax)
      .map((e) => [e.code, e.span.line, e.span.column]);
  };

  it("reports at the offset", () => {
    expect(
      where(
        "void f() {\n    u8[8] buf;\n    u64 v <- 1;\n    buf[4, 8] <- v;\n}",
      ),
    ).toEqual([["E0860", 4, 8]]);
  });

  it("checks a slice named through `this.`", () => {
    expect(
      where(
        "scope P {\n    u8[8] buf;\n    public void f() {\n        u64 v <- 1;\n        this.buf[4, 8] <- v;\n    }\n}",
      ),
    ).toEqual([["E0860", 5, 17]]);
  });

  it("leaves a compound slice to E0857", () => {
    expect(
      where("void f() {\n    u8[8] buf;\n    buf[4, 8] +<- 1;\n}"),
    ).toEqual([]);
  });

  describe("E0868 -- a known source into a bounded array (ADR-044, #2602)", () => {
    // Each element a slice writes is one byte of its source, lowest first
    it.each([
      {
        why: "an unsigned element past the bounds",
        body: "    mut wrap(0, 9) u8[4] digits;\n    digits[0, 2] <- 0x0A0B;",
        says: "Value 11 is outside the bounds 0 to 9",
      },
      {
        why: "the second element, the first being inside",
        body: "    mut wrap(0, 9) u8[4] digits;\n    digits[0, 2] <- 0x0B09;",
        says: "Value 11 is outside the bounds 0 to 9",
      },
      {
        why: "a signed element read as signed",
        body: "    mut clamp(-5, 5) i8[2] offsets;\n    offsets[0, 2] <- 0x01F6;",
        says: "Value -10 is outside the bounds -5 to 5",
      },
    ])("rejects $why", ({ body, says }) => {
      const [found] = errors(body);
      expect(found.code).toBe("E0868");
      expect(found.message).toBe(says);
    });

    it.each([
      {
        why: "every element inside the bounds",
        body: "    mut wrap(0, 9) u8[4] digits;\n    digits[0, 2] <- 0x0809;",
      },
      {
        why: "an array with no bounds",
        body: "    mut u8[4] plain;\n    plain[0, 2] <- 0x0A0B;",
      },
      {
        why: "a source known only at run time",
        body: "    mut wrap(0, 9) u8[4] digits;\n    mut u16 pair <- 0;\n    pair +<- 1;\n    digits[0, 2] <- pair;",
      },
    ])("accepts $why", ({ body }) => {
      expect(codes(body)).toEqual([]);
    });
  });
});
