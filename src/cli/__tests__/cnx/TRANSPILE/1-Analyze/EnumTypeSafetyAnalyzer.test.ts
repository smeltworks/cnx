import { describe, expect, it } from "vitest";

import EnumTypeSafetyAnalyzer from "../../../../../cnx/TRANSPILE/1-Analyze/EnumTypeSafetyAnalyzer";
import ValuePositions from "../../../../../cnx/TRANSPILE/1-Analyze/helpers/ValuePositions";
import testAnalysisContextFor from "./testAnalysisContextFor";

/**
 * #1322. ADR-017 enum type safety: E0428 (assignment) and E0434 (comparison),
 * replacing EIGHT throws in `output/` -- five in `EnumAssignmentValidator` and
 * three in `BinaryExprUtils`.
 *
 * The rule needs `knownEnums`, which 1.3 and 1.4 settle from the enums each
 * test's source declares -- the same path as production.
 */
const errors = (source: string) => {
  const { syntax, context } = testAnalysisContextFor(source, {
    cppMode: false,
  });
  return new EnumTypeSafetyAnalyzer(context).analyze(
    syntax,
    ValuePositions.of(syntax, context),
  );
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

    it("says nothing about a compound operator, which is E0857's", () => {
      // One mistake must not yield two diagnostics.
      expect(
        errors(
          "enum State { IDLE }\nvoid main() {\n    mut State s <- State.IDLE;\n    s +<- 1;\n}",
        ).filter((e) => e.code === "E0428"),
      ).toEqual([]);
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
    ).toEqual(["E0428@3:18", "E0428@7:20", "E0428@8:14", "E0434@8:21"]);
  });

  it("only equality and relational operators compare", () => {
    expect(
      at(["State s <- State.IDLE;", "u8 n <- s + 1;", "u8 m <- s & 1;"]),
    ).toEqual(["E0428@3:18"]);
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

  // A constant initializer is a write like any other (owner ruling on #2619,
  // 7446646175): it is judged field by field, a struct literal's fields in one too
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
});

// Derived, open to owner correction (#2583): a field whose enum has a gap
// cannot be clamped into a member, so a value known only at run time, or a
// compound operator, written to its whole bitmap is E0428
describe("EnumTypeSafetyAnalyzer -- a whole bitmap whose enum field has a gap (#2583)", () => {
  const SOURCE =
    "enum Level { L0, L2 <- 2 }\nbitmap8 Gapped { Level L[2], U[6] }\nenum Mode { M0, M1, M2 }\nbitmap8 Small { Mode P[2], U[6] }\nenum Rank { R1 <- 1, R2, R3 }\nbitmap8 Ranked { Rank R[2], U[6] }\n";
  const lines = (source: string) =>
    errors(`${SOURCE}${source}`).map((e) => [e.code, e.span.line]);

  it("rejects a run-time value and a compound operator", () => {
    const found = errors(
      `${SOURCE}void t(mut Gapped g, u8 raw) {\n    g <- raw;\n    g +<- 1;\n    g |<- raw;\n    g <- ~g;\n}`,
    );
    expect(found.map((e) => [e.code, e.span.line])).toEqual([
      ["E0428", 8],
      ["E0428", 9],
      ["E0428", 10],
      ["E0428", 11],
    ]);
    expect(found.map((e) => e.message).slice(0, 2)).toEqual([
      "Cannot write a value known only at run time to the whole bitmap: field 'L' holds the enum 'Level', whose values have a gap, so the value cannot be clamped into a member",
      "Cannot use '+<-' on the whole bitmap: field 'L' holds the enum 'Level', whose values have a gap, so the result cannot be clamped into a member",
    ]);
  });

  it("accepts a bitmap's own value, a member constant, a member, and enums with no gap between their lowest and highest members", () => {
    expect(
      lines(
        "void t(mut Gapped g, Gapped other, mut Small s, mut Ranked r, u8 raw) {\n    g <- other;\n    g <- 0x02;\n    g.L <- Level.L2;\n    s <- raw;\n    s +<- 1;\n    r <- raw;\n    r +<- 1;\n}",
      ),
    ).toEqual([]);
  });
});

// Owner ruling on #2619 (7446646175): a value known only at run time written
// to a whole bitmap is clamped into each enum-typed field's enum. 2.1 hands
// 2.2 each such value, as it is placed: a ternary whole, a list's element.
describe("EnumTypeSafetyAnalyzer -- the run-time writes 2.2 clamps (#2583)", () => {
  const SMALL =
    "enum Mode { M0, M1, M2 }\nbitmap8 Small { Mode P[2], U[6] }\nstruct Holder { Small s; }\n";
  const analyzed = (source: string) => {
    const { syntax, context } = testAnalysisContextFor(`${SMALL}${source}`, {
      cppMode: false,
    });
    const analyzer = new EnumTypeSafetyAnalyzer(context);
    analyzer.analyze(syntax, ValuePositions.of(syntax, context));
    return analyzer.clampedWrites();
  };
  const clamped = (source: string) =>
    [...analyzed(source).values]
      .map(([value, bitmap]) => [value.kind, value.span.line, bitmap])
      .sort((a, b) => Number(a[1]) - Number(b[1]));
  const compounds = (source: string) =>
    [...analyzed(source).compounds]
      .map(([site, bitmap]) => [site.operator, site.operatorSpan.line, bitmap])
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

  // An integer argument to a bitmap parameter is passed where C expects a
  // pointer, which #2622 decides; until it does, 2.2 has no argument to clamp
  it("records no call argument", () => {
    expect(
      clamped(
        "u8 take(Small s) {\n    return s.U;\n}\nu8 t(u8 raw) {\n    return take(raw);\n}",
      ),
    ).toEqual([]);
  });

  // Q4 on #2611: a compound result is clamped into each enum-typed field's
  // enum, as a run-time value written whole is, whatever the operator
  it("records each compound operation on the whole bitmap, whatever the operator", () => {
    expect(
      compounds(
        "void t(mut Small s, mut Holder h, u8 raw) {\n    s +<- 1;\n    s &<- 0x01;\n    h.s *<- raw;\n    s.U +<- 1;\n    s <- raw;\n}",
      ),
    ).toEqual([
      ["+<-", 5, "Small"],
      ["&<-", 6, "Small"],
      ["*<-", 7, "Small"],
    ]);
  });
});

// Each enum-typed field takes its own bits of a constant operand (derived,
// recorded on #2639). A step by `+` or `-` is ADR-044's literal-step rule: the
// field's slice is an error when it is not below the span of its enum's
// lowest..highest, since it saturates from every member. A bitwise slice is
// judged as a value (derived, open to owner correction). The bitmap and a
// constant written back to it is "the same operation" (owner ruling on
// #2619, 7446646175). The result is clamped in 2.2 whatever the operator.
describe("EnumTypeSafetyAnalyzer -- a constant compound operand on a whole bitmap (#2583)", () => {
  const SMALL =
    "enum Mode { M0, M1, M2 }\nbitmap8 Small { Mode P[2], U[6] }\nenum Rank { R1 <- 1, R2, R3 }\nbitmap8 Ranked { Rank R[2], U[6] }\n";
  const found = (source: string) => errors(`${SMALL}${source}`);

  it("rejects a step its field's slice saturates, as an operator or written back", () => {
    const rejected = found(
      "void t(mut Small s, mut Ranked r) {\n    s +<- 3;\n    s -<- 3;\n    s <- s + 3;\n    s <- 3 + s;\n    s <- s - 3;\n    r +<- 3;\n}",
    );
    expect(rejected.map((e) => [e.code, e.span.line])).toEqual([
      ["E0428", 6],
      ["E0428", 7],
      ["E0428", 8],
      ["E0428", 9],
      ["E0428", 10],
      ["E0428", 11],
    ]);
    expect(rejected.map((e) => e.message).slice(0, 2)).toEqual([
      "Cannot add 3 to the whole bitmap: field 'P' would step by 3, and its enum 'Mode' spans 3 values, so the step saturates from every member",
      "Cannot subtract 3 from the whole bitmap: field 'P' would step by 3, and its enum 'Mode' spans 3 values, so the step saturates from every member",
    ]);
  });

  it("rejects a bitwise slice no member has, as an operator or written back", () => {
    const rejected = found(
      "void t(mut Small s) {\n    s |<- 0x03;\n    s ^<- 0x07;\n    s <- s | 0x03;\n    s <- 0x03 ^ s;\n}",
    );
    expect(rejected.map((e) => [e.code, e.span.line])).toEqual([
      ["E0428", 6],
      ["E0428", 7],
      ["E0428", 8],
      ["E0428", 9],
    ]);
    expect(rejected.map((e) => e.message).slice(0, 3)).toEqual([
      "Cannot use '|<-' with 3 on the whole bitmap: field 'P' would take 3, which is no member of the enum 'Mode'",
      "Cannot use '^<-' with 7 on the whole bitmap: field 'P' would take 3, which is no member of the enum 'Mode'",
      "Cannot use '|' with 3 on the whole bitmap: field 'P' would take 3, which is no member of the enum 'Mode'",
    ]);
  });

  it("accepts a step below the span, a slice of 0, a member slice, `&`, and a run-time operand", () => {
    expect(
      found(
        "void t(mut Small s, mut Ranked r, u8 raw) {\n    s +<- 2;\n    s -<- 2;\n    s +<- 0x04;\n    s <- s + 2;\n    s <- 3 - s;\n    r +<- 2;\n    s |<- 0x02;\n    s |<- 0x7C;\n    s &<- 0x03;\n    s +<- raw;\n}",
      ),
    ).toEqual([]);
  });

  // Derived: a rule enforced somewhere is checked everywhere. A u8 rejects
  // `x +<- -1` as E0868, and a bitmap's backing type is unsigned too.
  it("rejects a negative constant as E0868, on any bitmap, wherever it is written", () => {
    const rejected = found(
      "bitmap8 Plain { L[2], U[6] }\nvoid t(mut Small s, mut Plain p) {\n    s +<- -1;\n    s -<- -3;\n    s <- s + -1;\n    p +<- -1;\n    s <- -1;\n    p <- -4;\n}",
    );
    expect(rejected.map((e) => [e.code, e.span.line])).toEqual([
      ["E0868", 7],
      ["E0868", 8],
      ["E0868", 9],
      ["E0868", 10],
      ["E0868", 11],
      ["E0868", 12],
    ]);
    expect(rejected.map((e) => e.message).slice(2, 5)).toEqual([
      "Negative value -1 cannot be used with '+' on the whole bitmap: its fields hold no negative values",
      "Negative value -1 cannot be used with '+<-' on the whole bitmap: its fields hold no negative values",
      "Negative value -1 cannot be written to a bitmap: its fields hold no negative values",
    ]);
  });
});
