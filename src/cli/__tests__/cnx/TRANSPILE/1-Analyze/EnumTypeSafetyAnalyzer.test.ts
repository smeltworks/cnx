import { describe, expect, it } from "vitest";

import EnumTypeSafetyAnalyzer from "../../../../../cnx/TRANSPILE/1-Analyze/EnumTypeSafetyAnalyzer";
import ValuePositions from "../../../../../cnx/TRANSPILE/1-Analyze/helpers/ValuePositions";
import WholeBitmapOperations from "../../../../../cnx/TRANSPILE/1-Analyze/helpers/WholeBitmapOperations";
import TypeAssignmentAnalyzer from "../../../../../cnx/TRANSPILE/1-Analyze/TypeAssignmentAnalyzer";
import SourceOrder from "../../../../../cnx/utils/SourceOrder";
import testAnalysisContextFor from "./testAnalysisContextFor";

/**
 * #1322. ADR-017 enum type safety: E0428 (assignment) and E0434 (comparison),
 * replacing EIGHT throws in `output/` -- five in `EnumAssignmentValidator` and
 * three in `BinaryExprUtils`.
 *
 * The rule needs `knownEnums`, which 1.3 and 1.4 settle from the enums each
 * test's source declares -- the same path as production.
 *
 * Whether a value lands in an enum is the one type-assignment check's (E0428,
 * #1498), which runs in the same 2.1 step as this analyzer, so each test
 * reads what both report, in source order.
 */
const errors = (source: string) => {
  const { syntax, context } = testAnalysisContextFor(source, {
    cppMode: false,
  });
  const positions = ValuePositions.of(syntax, context);
  return [
    ...new EnumTypeSafetyAnalyzer(context).analyze(
      syntax,
      positions,
      WholeBitmapOperations.of(syntax, positions, context),
    ),
    ...new TypeAssignmentAnalyzer(context).analyze(syntax, positions),
  ].sort(SourceOrder.bySpan);
};

describe("EnumTypeSafetyAnalyzer", () => {
  describe("assignment (E0428)", () => {
    it("rejects an integer literal, with a real position", () => {
      const found = errors(
        "enum State { IDLE, RUNNING }\nvoid main() {\n    State s <- State.IDLE;\n    s <- 1;\n}",
      );
      expect(found).toHaveLength(1);
      expect(found[0].code).toBe("E0428");
      expect(found[0].span.line).toBe(4);
      expect(found[0].span.column).toBeGreaterThan(0);
      expect(found[0].message).toContain("integer");
    });

    it("rejects an arithmetic expression of integers -- the folded case", () => {
      // REGRESSION. The codegen check matched the source text against a pattern for a bare
      // integer literal, so `1 + 1` was not one; constant folding to `2`
      // happens later, in codegen, and it emitted `State d = 2;`.
      const found = errors(
        "enum State { IDLE, RUNNING }\nvoid main() {\n    State d <- 1 + 1;\n}",
      );
      expect(found).toHaveLength(1);
      expect(found[0].message).toContain("integer");
    });

    it("rejects a member of a different enum", () => {
      const found = errors(
        "enum State { IDLE }\nenum Power { ON }\nvoid main() {\n    State s <- Power.ON;\n}",
      );
      expect(found).toHaveLength(1);
      expect(found[0].message).toBe("Cannot assign Power enum to State enum");
    });

    // The three assignments the rule must stay SILENT on. One table rather
    // than three near-identical cases, with each row's reason kept: they are
    // the controls this rule turns on, and a reader needs to know why each one
    // is legal, not just that it passes.
    it.each([
      [
        "a member of the target enum",
        "enum State { IDLE, RUNNING }\nvoid main() {\n    State s <- State.IDLE;\n}",
      ],
      [
        // Typing a cast by what is INSIDE the parentheses would see the
        // literal and reject the form ADR-017 sanctions.
        "an explicit cast, which ADR-017 makes the conversion",
        "enum State { IDLE }\nvoid main() {\n    State s <- (State)1;\n}",
      ],
      [
        // An undeclared name is E0427's to report. Guessing here would produce
        // a second diagnostic for one mistake, and would fire on valid code
        // wherever this resolver has a gap.
        "a value nothing declares",
        "enum State { IDLE }\nvoid main() {\n    State s <- undeclared;\n}",
      ],
    ])("accepts %s", (_reason, source) => {
      expect(errors(source)).toEqual([]);
    });

    it("reports every offending assignment, not just the first", () => {
      const found = errors(
        "enum State { IDLE }\nvoid main() {\n    State a <- 1;\n    State b <- 2;\n}",
      );
      expect(found).toHaveLength(2);
    });

    // ADR-024: `s +<- 1` is `s <- s + 1`, and judged as it. In 2.1 the
    // operand rule's E0925 runs first, so the file gets one diagnostic
    it("judges a compound as its operation, as `s <- s + 1` is", () => {
      const codes = (statement: string) =>
        errors(
          `enum State { IDLE }\nvoid main() {\n    mut State s <- State.IDLE;\n    ${statement}\n}`,
        ).map((e) => e.code);
      expect(codes("s +<- 1;")).toEqual(["E0428"]);
      expect(codes("s +<- 1;")).toEqual(codes("s <- s + 1;"));
    });
  });

  describe("comparison (E0434)", () => {
    it("rejects an enum compared to an integer", () => {
      const found = errors(
        "enum State { IDLE }\nvoid main() {\n    State s <- State.IDLE;\n    if (s = 0) { }\n}",
      );
      expect(found).toHaveLength(1);
      expect(found[0].code).toBe("E0434");
      expect(found[0].span.line).toBe(4);
    });

    it("rejects two different enum types", () => {
      const found = errors(
        "enum State { IDLE }\nenum Power { ON }\nvoid main() {\n    State s <- State.IDLE;\n    if (s = Power.ON) { }\n}",
      );
      expect(found).toHaveLength(1);
      expect(found[0].message).toBe("Cannot compare State enum to Power enum");
    });

    it("accepts an enum compared to its own member", () => {
      expect(
        errors(
          "enum State { IDLE }\nvoid main() {\n    State s <- State.IDLE;\n    if (s = State.IDLE) { }\n}",
        ),
      ).toEqual([]);
    });

    it("accepts a comparison with no enum on either side", () => {
      expect(
        errors(
          "enum State { IDLE }\nvoid main() {\n    u32 n <- 1;\n    if (n = 0) { }\n}",
        ),
      ).toEqual([]);
    });
  });

  describe("name resolution", () => {
    it("resolves a scope's own enum written bare, with `this.`, and qualified", () => {
      // The three spellings of one type. An earlier version resolved only some
      // of them, which INVERTED the rule inside a scope: correct assignments
      // were reported as non-enum values, and twelve fixtures caught it.
      const source = [
        "scope Motor {",
        "    public enum Mode { SLOW, FAST }",
        "    public this.Mode bare() {",
        "        this.Mode a <- Mode.SLOW;",
        "        this.Mode b <- this.Mode.FAST;",
        "        return a;",
        "    }",
        "}",
      ].join("\n");
      expect(errors(source)).toEqual([]);
    });

    it("resolves a global enum written with `global.`", () => {
      // `global.` states FILE scope, so it must NOT be qualified by the
      // enclosing scope -- doing so produced a name matching nothing, which
      // read as "not an enum".
      const source = [
        "enum EGlobal { A, B }",
        "scope S {",
        "    public EGlobal read() {",
        "        global.EGlobal v <- global.EGlobal.A;",
        "        return v;",
        "    }",
        "}",
      ].join("\n");
      expect(errors(source)).toEqual([]);
    });
  });
});

// #1991: read off 1.2's syntax, a `for` header's declaration is a site like any
// other -- the parse-tree listener hooked `variableDeclaration` alone, so
// `for (State s <- 1; ...)` compiled.
describe("EnumTypeSafetyAnalyzer -- sites on 1.2's syntax", () => {
  const at = (body: readonly string[]) =>
    errors(
      [
        "enum State { IDLE, RUNNING }",
        "scope S {",
        "    State held <- 1;",
        "}",
        "void main(u8 i) {",
        ...body.map((line) => `    ${line}`),
        "}",
      ].join("\n"),
    ).map((e) => `${e.code}@${e.span.line}:${e.span.column}`);

  it("reads a scope member, a for header and a comparison's right operand", () => {
    expect(
      at([
        "State s <- State.IDLE;",
        "for (State k <- 1; i < 3; i +<- 1) { }",
        "for (s <- 2; s = 1; s <- State.IDLE) { }",
        "s +<- 1;",
      ]),
    ).toEqual([
      "E0428@3:18",
      "E0428@7:20",
      "E0428@8:14",
      "E0434@8:21",
      "E0428@9:4",
    ]);
  });

  it("only equality and relational operators compare", () => {
    expect(
      at(["State s <- State.IDLE;", "u8 n <- s + 1;", "u8 m <- s & 1;"]),
      // An enum's operation keeps its category into a u8 (E0945, #1498),
      // which the type-assignment check this harness runs decides
    ).toEqual(["E0428@3:18", "E0945@7:12", "E0945@8:12"]);
  });

  it("a path of members that resolves to nothing names nothing", () => {
    expect(at(["State s <- this.Other.X;", "State t <- f();"])).toEqual([
      "E0428@3:18",
      "E0428@6:15",
    ]);
  });
});

// #2583, derived from ADR-034 rule 2: an integer put into a field typed by an
// enum, through its bits or through the whole bitmap
describe("EnumTypeSafetyAnalyzer -- a field typed by an enum (#2583)", () => {
  const SMALL = "enum Mode { M0, M1, M2 }\nbitmap8 Small { Mode P[2], U[6] }\n";

  it("rejects a write to a bit or a bit range of the field (E0428)", () => {
    const found = errors(
      `${SMALL}void t(mut Small s) {\n    s.P[0] <- true;\n    s.P[0, 2] <- 3;\n}`,
    );
    expect(found.map((e) => [e.code, e.span.line])).toEqual([
      ["E0428", 4],
      ["E0428", 5],
    ]);
    expect(found[0].message).toBe(
      "Cannot write bits of field 'P': it holds the enum 'Mode'",
    );
  });

  it("allows the same writes to an untyped field, and a member to the field", () => {
    expect(
      errors(
        `${SMALL}void t(mut Small s) {\n    s.U[0, 2] <- 3;\n    s.P <- Mode.M2;\n}`,
      ),
    ).toEqual([]);
  });

  it("judges a constant written to the whole bitmap field by field (E0428)", () => {
    const found = errors(
      `${SMALL}void t(mut Small s) {\n    s <- 0x07;\n    s <- 0x06;\n}`,
    );
    expect(found.map((e) => [e.code, e.span.line])).toEqual([["E0428", 4]]);
    expect(found[0].message).toBe(
      "Cannot write 7 to the whole bitmap: field 'P' would hold 3, which is no member of the enum 'Mode'",
    );
  });

  it("leaves a runtime value, a bitmap's own value and a negative one alone", () => {
    expect(
      errors(
        `${SMALL}u8 raw(u8 b) {\n    return b;\n}\nvoid t(mut Small s, Small other) {\n    s <- raw(3);\n    s <- other;\n    s <- -1;\n}`,
      ).map((e) => e.code),
    ).not.toContain("E0428");
  });
});

// #2623, #2583 round 4: one judgment of a value flowing into a type, at every
// place a value lands
describe("EnumTypeSafetyAnalyzer -- a value flowing into an enum (#2623)", () => {
  const MODE =
    "enum Mode { M0, M1, M2 }\nstruct Holder { Mode m; }\nvoid take(Mode m) { }\n";
  const lines = (source: string) =>
    errors(`${MODE}${source}`).map((e) => [e.code, e.span.line]);

  it("rejects an integer passed as an argument, returned, or given to a field", () => {
    expect(
      lines(
        "Mode give() {\n    return 3;\n}\nvoid t(mut Holder h) {\n    take(3);\n    h <- {m: 3};\n}",
      ),
    ).toEqual([
      ["E0428", 5],
      ["E0428", 8],
      ["E0428", 9],
    ]);
  });

  it("judges each arm of a ternary, and each element of a list", () => {
    expect(
      lines(
        "void t(mut Mode m, bool c) {\n    m <- (c = true) ? Mode.M1 : 3;\n    Mode[2] a <- [Mode.M0, 2];\n}",
      ),
    ).toEqual([
      ["E0428", 5],
      ["E0428", 6],
    ]);
  });

  it("accepts a member at every one of those places", () => {
    expect(
      lines(
        "Mode give() {\n    return Mode.M2;\n}\nvoid t(mut Holder h, mut Mode m, bool c) {\n    take(Mode.M1);\n    h <- {m: Mode.M0};\n    m <- (c = true) ? Mode.M1 : Mode.M2;\n    Mode[2] a <- [Mode.M0, Mode.M1];\n}",
      ),
    ).toEqual([]);
  });
});

describe("EnumTypeSafetyAnalyzer -- a constant flowing into a bitmap (#2583)", () => {
  const SMALL =
    "enum Mode { M0, M1, M2 }\nbitmap8 Small { Mode P[2], U[6] }\nstruct Holder { Small s; }\n";
  const lines = (source: string) =>
    errors(`${SMALL}${source}`).map((e) => [e.code, e.span.line]);

  it("judges a constant returned, given to a field, or in a ternary arm", () => {
    expect(
      lines(
        "Small give() {\n    return 3;\n}\nvoid t(mut Holder h, mut Small s, bool c) {\n    h <- {s: 0x07};\n    s <- (c = true) ? 0x02 : 0x03;\n}",
      ),
    ).toEqual([
      ["E0428", 5],
      ["E0428", 8],
      ["E0428", 9],
    ]);
  });

  it("accepts constants whose field bits are members", () => {
    expect(
      lines(
        "Small give() {\n    return 0x02;\n}\nvoid t(mut Holder h, mut Small s, bool c) {\n    h <- {s: 0x06};\n    s <- (c = true) ? 0x02 : 0x01;\n}",
      ),
    ).toEqual([]);
  });

  // A constant initializer is a write like any other: it is judged field by
  // field, a struct literal's fields in one too
  it("judges an initializer, a struct literal's fields in one too", () => {
    expect(
      lines(
        "Small kept <- 0x03;\nvoid t() {\n    Small s <- 0x03;\n    Holder h <- {s: 0x03};\n    Small ok <- 0x02;\n}",
      ),
    ).toEqual([
      ["E0428", 4],
      ["E0428", 6],
      ["E0428", 7],
    ]);
  });

  // A literal past 2^53 is a value no `number` holds. The fold reads the
  // evaluator's own value, so the literal is as known as a smaller one: a
  // static initializer built from one is no E0909, and its bits are judged.
  it("knows a literal past 2^53, in a static initializer and a local one", () => {
    expect(
      lines(
        "Small kept <- 0x20000000000012 & 0x12;\nSmall bad <- 0x20000000000013 & 0x13;\nvoid t() {\n    Small s <- 0x20000000000013 & 0x13;\n    Small ok <- 0x20000000000012 & 0x12;\n}",
      ),
    ).toEqual([
      ["E0428", 5],
      ["E0428", 7],
    ]);
  });
});

// Owner ruling on #2583 (7552172740): a field whose enum has a gap is
// clamped to its nearest member, so a value known only at run time and a
// compound operator are accepted on its whole bitmap, and a constant is
// judged as on any other
describe("EnumTypeSafetyAnalyzer -- a whole bitmap whose enum field has a gap (#2583)", () => {
  const SOURCE =
    "enum Level { L0, L2 <- 2 }\nbitmap8 Gapped { Level L[2], U[6] }\n";
  const lines = (source: string) =>
    errors(`${SOURCE}${source}`).map((e) => [e.code, e.span.line]);

  it("accepts a run-time value and a compound operator", () => {
    expect(
      lines(
        "void t(mut Gapped g, Gapped other, u8 raw) {\n    g <- raw;\n    g +<- 1;\n    g |<- raw;\n    g <- ~g;\n    g <- other;\n    g <- 0x02;\n    g.L <- Level.L2;\n}",
      ),
    ).toEqual([]);
  });

  it("rejects a constant whose bits in the gap are no member", () => {
    expect(
      lines("void t(mut Gapped g) {\n    g <- 0x01;\n    g |<- 0x03;\n}"),
    ).toEqual([
      ["E0428", 4],
      ["E0428", 5],
    ]);
  });
});

// A value known only at run time written to a whole bitmap is clamped to
// each enum-typed field's nearest member. 2.1 hands 2.2 each such value, as
// it is placed: a ternary whole, a list's element.
describe("EnumTypeSafetyAnalyzer -- the run-time writes 2.2 clamps (#2583)", () => {
  const SMALL =
    "enum Mode { M0, M1, M2 }\nbitmap8 Small { Mode P[2], U[6] }\nstruct Holder { Small s; }\n";
  const analyzed = (source: string) => {
    const { syntax, context } = testAnalysisContextFor(`${SMALL}${source}`, {
      cppMode: false,
    });
    const analyzer = new EnumTypeSafetyAnalyzer(context);
    const positions = ValuePositions.of(syntax, context);
    analyzer.analyze(
      syntax,
      positions,
      WholeBitmapOperations.of(syntax, positions, context),
    );
    return analyzer.clampedWrites();
  };
  const clamped = (source: string) =>
    [...analyzed(source).values]
      .map(([value, bitmap]) => [value.kind, value.span.line, bitmap])
      .sort((a, b) => Number(a[1]) - Number(b[1]));
  const compounds = (source: string) =>
    [...analyzed(source).compounds]
      .map(([site, bitmap]) => [
        site.compound?.operator ?? "<-",
        site.operatorSpan.line,
        bitmap,
      ])
      .sort((a, b) => Number(a[1]) - Number(b[1]));

  it("records each run-time value placed into the whole bitmap", () => {
    expect(
      clamped(
        "Small give(u8 b) {\n    return b;\n}\nvoid t(mut Small s, u8 raw, bool c) {\n    Small d <- raw;\n    s <- ~s;\n    s <- (c = true) ? raw : 0x01;\n    Holder h <- {s: raw};\n    Small[2] a <- [raw, 0x01];\n}",
      ),
    ).toEqual(
      [
        ["identifier", 5],
        ["identifier", 8],
        ["unary", 9],
        ["ternary", 10],
        ["identifier", 11],
        ["identifier", 12],
      ].map(([kind, line]) => [kind, line, "Small"]),
    );
  });

  it("records no constant, no stored value of the bitmap, and no field", () => {
    expect(
      clamped(
        "void t(mut Small s, Small other, Mode m) {\n    s <- 0x02;\n    s <- other;\n    s.P <- m;\n}",
      ),
    ).toEqual([]);
  });

  // An argument is a value written whole to its parameter's bitmap: C
  // copies it into the bitmap the parameter points at, and C++ binds the
  // copy (#2622)
  it("records a call argument as a value written whole", () => {
    expect(
      clamped(
        "u8 take(Small s) {\n    return s.U;\n}\nu8 t(u8 raw) {\n    return take(raw);\n}",
      ),
    ).toEqual([["identifier", 8, "Small"]]);
  });

  // A `mut` parameter writes the caller's own object (ADR-071): nothing is
  // copied into its bitmap, so nothing is clamped (#2776 review)
  it("records no argument for a mut parameter, which takes the caller's own object", () => {
    expect(
      clamped(
        "void set(mut Small s) {\n    s.U <- 1;\n}\nu8 take(Small s) {\n    return s.U;\n}\nu8 t(mut u8 raw) {\n    set(raw);\n    return take(raw);\n}",
      ),
    ).toEqual([["identifier", 12, "Small"]]);
  });

  // A compound result is clamped as a run-time value written whole is, for
  // every arithmetic and bitwise operator a whole bitmap takes (owner ruling
  // on #2583, 7557866933); a compound on one field is not a whole write
  it("records each compound operation on the whole bitmap a clamp follows", () => {
    expect(
      compounds(
        "void t(mut Small s, mut Holder h, u8 raw) {\n    s +<- 1;\n    s &<- 0x01;\n    h.s ^<- raw;\n    s.U +<- 1;\n    s <- raw;\n    s *<- raw;\n    s <<<- 1;\n}",
      ),
    ).toEqual([
      ["+<-", 5, "Small"],
      ["&<-", 6, "Small"],
      ["^<-", 7, "Small"],
      ["*<-", 10, "Small"],
      ["<<<-", 11, "Small"],
    ]);
  });
});

// Owner ruling on #2583 (7552172740): what is known at compile time is an
// error, and a clamp is for what is known only at run time. Derived from
// it: `|` with a constant that sets every bit of a field, and `&` with one
// that clears every bit, fix the field whatever it held, so each is E0428
// where the fixed value is no member. `+`, `-` and `^` depend on the
// bitmap's value, so they are clamped.
describe("EnumTypeSafetyAnalyzer -- a constant compound operand on a whole bitmap (#2583)", () => {
  const SMALL =
    "enum Mode { M0, M1, M2 }\nbitmap8 Small { Mode P[2], U[6] }\nenum Rank { R1 <- 1, R2, R3 }\nbitmap8 Ranked { Rank R[2], U[6] }\n";
  const found = (source: string) => errors(`${SMALL}${source}`);

  it("rejects `|` and `&` that fix a field to no member, as an operator or written back", () => {
    const rejected = found(
      "void t(mut Small s, mut Small d, mut Ranked r) {\n    s |<- 0x03;\n    s <- s | 0x03;\n    d <- 0x03 | s;\n    r &<- 0xFC;\n    r <- r & 0xFC;\n}",
    );
    expect(rejected.map((e) => [e.code, e.span.line])).toEqual([
      ["E0428", 6],
      ["E0428", 7],
      ["E0428", 8],
      ["E0428", 9],
      ["E0428", 10],
    ]);
    expect(rejected.map((e) => e.message).slice(0, 4)).toEqual([
      "Cannot use '|<-' on the whole bitmap: field 'P' would hold 3 whatever it held, which is no member of the enum 'Mode'",
      "Cannot write the result of '|' to the whole bitmap: field 'P' would hold 3 whatever it held, which is no member of the enum 'Mode'",
      "Cannot write the result of '|' to the whole bitmap: field 'P' would hold 3 whatever it held, which is no member of the enum 'Mode'",
      "Cannot use '&<-' on the whole bitmap: field 'R' would hold 0 whatever it held, which is no member of the enum 'Rank'",
    ]);
  });

  // One fold over the expression decides it, so a chain of operators, a
  // nested one, an operand only partly known and a value of another type
  // are judged as one operator on the bitmap is
  it("rejects a field fixed by more than one operator, or by an operand partly known", () => {
    const rejected = found(
      "u8 rt(u8 b) {\n    return b;\n}\nvoid t(mut Small s, mut Small d, u8 raw) {\n    s <- s | 0x01 | 0x02;\n    s <- (s | 0x03) & 0xFF;\n    s <- 0x03 | s | 0x00;\n    s |<- (raw | 0x03);\n    d <- rt(1) | 0x03;\n}",
    );
    expect(rejected.map((e) => [e.code, e.span.line])).toEqual([
      ["E0428", 9],
      ["E0428", 10],
      ["E0428", 11],
      ["E0428", 12],
      ["E0428", 13],
    ]);
    expect(rejected[1].message).toBe(
      "Cannot write the result of '&' to the whole bitmap: field 'P' would hold 3 whatever it held, which is no member of the enum 'Mode'",
    );
  });

  // `~` of a constant is the bits it sets at the bitmap's width, unsigned:
  // `~0xFE` is 0x01, so P holds M1, and no negative value is written
  it("folds `~` of a constant at the bitmap's width, unsigned", () => {
    const rejected = found(
      "void t(mut Small s, mut Ranked r) {\n    s <- ~0xFE;\n    s <- ~0xFF;\n    s <- ~0x00;\n    s |<- ~0xFC;\n    r &<- ~0x03;\n}",
    );
    expect(rejected.map((e) => [e.code, e.span.line])).toEqual([
      ["E0428", 8],
      ["E0428", 9],
      ["E0428", 10],
    ]);
    expect(rejected[0].message).toBe(
      "Cannot write 255 to the whole bitmap: field 'P' would hold 3, which is no member of the enum 'Mode'",
    );
  });

  // A field at the top of a bitmap32 is read from its unsigned bits
  it("judges a field at bit 31 of a bitmap32", () => {
    expect(
      found(
        "bitmap32 Wide { U[30], Mode TOP[2] }\nvoid t(mut Wide w) {\n    w <- 0xC0000000;\n    w <- 0x80000000;\n    w |<- 0xC0000000;\n}",
      ).map((e) => [e.code, e.span.line]),
    ).toEqual([
      ["E0428", 7],
      ["E0428", 9],
    ]);
  });

  // The fold follows every whole-bitmap operation, each operator of a level
  // in turn: `(s | 0x03) - 1 + 1` leaves P at 3 whatever s held. Its `+`
  // and `-` saturate at the width (ADR-044), so `(s | 0x03) + 1 - 1` is
  // 0xFE of a full `s`, with M2 in P, and nothing is known of it
  it("folds a level of mixed operators through each operator in turn", () => {
    const rejected = found(
      "void t(mut Small s) {\n    s <- (s | 0x03) - 1 + 1;\n    s <- (s | 0x03) + 1 - 1;\n    s <- (s | 0x03) - 1;\n}",
    );
    expect(rejected.map((e) => [e.code, e.span.line])).toEqual([["E0428", 6]]);
    expect(rejected[0].message).toBe(
      "Cannot write the result of '-' to the whole bitmap: field 'P' would hold 3 whatever it held, which is no member of the enum 'Mode'",
    );
  });

  // Each whole-bitmap operation is computed at the bitmap's width, so
  // `t << 2` drops its top bits and `(t << 2) >> 2` vacates them, as `t >> 2`
  // does
  it("knows the vacated bits of `>>` of every whole-bitmap operation, computed at the width", () => {
    const rejected = found(
      "bitmap8 TopRanked { U[6], Rank R[2] }\nvoid t(mut TopRanked t) {\n    t <- (t << 2) >> 2;\n    t <- t >> 2;\n    t >><- 2;\n}",
    );
    expect(rejected.map((e) => [e.code, e.span.line])).toEqual([
      ["E0428", 7],
      ["E0428", 8],
      ["E0428", 9],
    ]);
  });

  // The fold follows the operations computed at this bitmap's width only:
  // A result written to a bitmap is the bitmap's (#1754): `raw + 4` is
  // computed at R's width with the rest, and so is `(w << 2) >> 2`, whose
  // top two bits are then known to be 0 whatever the bitmap24 held
  it("computes every operation of a value written to a bitmap at its width", () => {
    expect(
      found(
        "bitmap24 Wide { U[24] }\nbitmap8 TopRanked { U[6], Rank R[2] }\nvoid t(mut Ranked r, mut TopRanked top, Wide w, u8 raw) {\n    r <- raw + 4 + (r & 0xFC);\n    top <- (w << 2) >> 2;\n    r <- r & 0xFC;\n}",
      ).map((e) => [e.code, e.span.line]),
    ).toEqual([
      ["E0428", 9],
      ["E0428", 10],
    ]);
  });

  it("accepts a step of any size, `^`, a partial `|` or `&`, a fixed member, and a run-time operand", () => {
    expect(
      found(
        "void t(mut Small s, mut Ranked r, u8 raw) {\n    s +<- 3;\n    s -<- 3;\n    s <- s + 3;\n    s <- 3 - s;\n    r +<- 3;\n    s ^<- 0x07;\n    s <- 0x03 ^ s;\n    s |<- 0x02;\n    s |<- 0x01;\n    s &<- 0x01;\n    s &<- 0xFC;\n    r &<- 0xFE;\n    r |<- 0x03;\n    s |<- raw;\n}",
      ),
    ).toEqual([]);
  });

  // A negative constant has no bits a field of the unsigned bitmap can take,
  // so where a field's bits are judged it is E0868, as on a u8
  it("rejects a negative constant as E0868 where an enum field's bits are judged", () => {
    const rejected = found(
      "void t(mut Small s) {\n    s <- -1;\n    s |<- -1;\n    s <- s | -1;\n}",
    );
    expect(rejected.map((e) => [e.code, e.span.line])).toEqual([
      ["E0868", 6],
      ["E0868", 7],
      ["E0868", 8],
    ]);
    expect(rejected.map((e) => e.message).slice(0, 2)).toEqual([
      "Negative value -1 cannot be written to the whole bitmap: its fields hold no negative values",
      "Negative value -1 cannot be used with '|<-' on the whole bitmap: its fields hold no negative values",
    ]);
  });

  // `+` and `-` are clamped, so a negative step is judged by no field; a
  // bitmap with no enum field is left to its own rule
  it("leaves a negative step, and a bitmap with no enum field, to other rules", () => {
    expect(
      found(
        "bitmap8 Plain { L[2], U[6] }\nvoid t(mut Small s, mut Plain p) {\n    s +<- -1;\n    s -<- -3;\n    s <- s + -1;\n    p +<- -1;\n    p |<- -1;\n    p <- -4;\n    p <- p | -1;\n}",
      ),
    ).toEqual([]);
  });

  // A negative `&` operand's zero bits are C's: `-4` clears P, so P holds
  // M0, a member, and R1 is no Rank
  it("judges a negative `&` operand by the bits it clears", () => {
    expect(
      found(
        "void t(mut Small s, mut Ranked r) {\n    s &<- -4;\n    r &<- -4;\n    s <- s & -4;\n    r <- r & -4;\n}",
      ).map((e) => [e.code, e.span.line]),
    ).toEqual([
      ["E0428", 7],
      ["E0428", 9],
    ]);
  });
});

// The fold reads a bitmap const by the walk every constant fold reads, and
// computes each operation in the type 2.1 decided for it
describe("EnumTypeSafetyAnalyzer -- a fold in the computed type (#2583)", () => {
  const SMALL =
    "enum Mode { M0, M1, M2 }\nbitmap8 Small { Mode P[2], U[6] }\nSmall BASE <- 0x06;\nscope Dev { public Small BASE <- 0x06; }\n";
  const lines = (source: string) =>
    errors(`${SMALL}${source}`).map((e) => [e.code, e.span.line]);

  // `BASE.U + 1` is 2, not `BASE + 1`, which would put 3 in P
  it("folds a bitmap const bare and through its scope, and no field of it", () => {
    expect(
      lines(
        "void t(mut Small s) {\n    s <- BASE | 0x03;\n    s <- Dev.BASE | 0x03;\n    s <- BASE.U + 1;\n}",
      ),
    ).toEqual([
      ["E0428", 6],
      ["E0428", 7],
    ]);
  });

  // -1 converted to `uint32_t` is 0xFFFFFFFF, so `0x07 % NEG` is 7; a
  // `u64` operand keeps its bits above 32, so `WIDE % 0x100000000` is 3
  it("computes a negative operand and a 64-bit one as C converts them", () => {
    expect(
      lines(
        "i32 NEG <- -1;\nu64 WIDE <- 0x100000003;\nvoid t(mut Small s) {\n    s <- 0x07 % NEG;\n    s <- WIDE % 0x100000000;\n    s <- 0x06 % NEG;\n}",
      ),
    ).toEqual([
      ["E0428", 8],
      ["E0428", 9],
    ]);
  });

  // A float operand has no integer width, so it is not converted and C
  // computes the operation in double: nothing is known of `0x04 * k`, whose
  // low two bits an integer product would fix at 0, no Level
  it("knows nothing of arithmetic with an operand it does not convert", () => {
    expect(
      lines(
        "enum Level { Low <- 1, High }\nbitmap8 Gauge { Level L[2], U[6] }\nvoid t(mut Small s, mut Gauge g, f64 k, bool c) {\n    g <- 0x04 * k;\n    g <- 0x04 * ((c = true) ? k : 0x01);\n    s <- 0x03 | ((c = true) ? 0x02 : 0x01);\n}",
      ),
    ).toEqual([["E0428", 10]]);
  });

  // A shift's amount is judged against the width of the value shifted, as
  // E0873 judges it: a u16's own for the level's first link, the bitmap's
  // for each later link, which is the link before it cut to the bitmap, and
  // for a nested operation. `REG >> 8` is 0xAB and `TOP >> 8 >> 1` is 0x7F,
  // 3 in P; `(raw + 1) << 9` shifts a bitmap value by more than its width,
  // which #2678 decides, so nothing is known of it and Low is no 0. An
  // unsuffixed literal is shifted at the width of its value: `1 << 9` is
  // 512, outside the bitmap, which is E0910 and judges no field
  it("judges a shift's amount by the width of the value it shifts", () => {
    expect(
      lines(
        "u16 REG <- 0xAB00;\nu16 TOP <- 0xFF00;\nenum Level { Low <- 1, High }\nbitmap8 Gauge { Level L[2], U[6] }\nvoid t(mut Small s, mut Gauge g, u16 raw) {\n    s <- REG >> 8;\n    s <- TOP >> 8 >> 1;\n    g <- (raw + 1) << 9;\n    s <- REG >> 16;\n    g <- 1 << 9;\n}",
      ),
    ).toEqual([
      ["E0428", 10],
      ["E0428", 11],
      ["E0910", 14],
    ]);
  });

  // An enum member is a constant the program knows, so it gets a width from
  // its value as a literal does, and the fold knows the result: `~M0` and
  // `0x03 | M0` put 3 in P, no Mode; `0x04 | M1` puts M1 there. E0925
  // rejects an enum operand as an earlier step of a whole program.
  it("knows an operation on an enum member, which has the width of its value", () => {
    expect(
      lines(
        "void t(mut Small s, bool c) {\n    s <- ~Mode.M0;\n    s <- 0x03 | Mode.M0;\n    s <- 0x03 | ((c = true) ? Mode.M0 : Mode.M1);\n    s <- 0x04 | Mode.M1;\n}",
      ),
    ).toEqual([
      ["E0428", 6],
      ["E0428", 7],
      ["E0428", 8],
    ]);
  });
});
