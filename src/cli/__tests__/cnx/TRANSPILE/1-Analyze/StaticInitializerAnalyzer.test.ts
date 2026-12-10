import { describe, expect, it } from "vitest";

import StaticInitializerAnalyzer from "../../../../../cnx/TRANSPILE/1-Analyze/StaticInitializerAnalyzer";
import StaticInitializers from "../../../../../cnx/TRANSPILE/1-Analyze/helpers/StaticInitializers";
import ValuePositions from "../../../../../cnx/TRANSPILE/1-Analyze/helpers/ValuePositions";
import WholeBitmapOperations from "../../../../../cnx/TRANSPILE/1-Analyze/helpers/WholeBitmapOperations";
import EnumTypeSafetyAnalyzer from "../../../../../cnx/TRANSPILE/1-Analyze/EnumTypeSafetyAnalyzer";
import PrivateConstSpelling from "../../../../../cnx/TRANSPILE/2-Plan/PrivateConstSpelling";
import testAnalysisContextFor from "./testAnalysisContextFor";
import type THeaderMacro from "../../../../../cnx/types/THeaderMacro";

/**
 * #1735: a static-storage initializer is a value fixed at compile time, so
 * each value in it is folded at the type its position holds it at -- E0910
 * where that would clamp or wrap, E0909 where it has no value.
 */
const setUp = (source: string, macros?: Record<string, THeaderMacro>) => {
  const { syntax, context } = testAnalysisContextFor(
    source,
    macros === undefined ? { cppMode: false } : { cppMode: false, macros },
  );
  const positions = ValuePositions.of(syntax, context);
  const wholeBitmap = WholeBitmapOperations.of(syntax, positions, context);
  // The clamps 2.1 decided, which the static-initializer step reads after it
  const enumTypeSafety = new EnumTypeSafetyAnalyzer(context);
  enumTypeSafety.analyze(syntax, positions, wholeBitmap);
  const clamped = enumTypeSafety.unknownValues();
  return { syntax, context, positions, wholeBitmap, clamped };
};

/** Two macros cnx cannot read: each is a cast */
const UNREAD: Record<string, THeaderMacro> = {
  RAW: { kind: "unreadable" },
  OTHER: { kind: "unreadable" },
};

const codes = (
  source: string,
  macros?: Record<string, THeaderMacro>,
): string[] => {
  const { syntax, context, positions, wholeBitmap, clamped } = setUp(
    source,
    macros,
  );
  return new StaticInitializerAnalyzer(context)
    .analyze(syntax, positions, wholeBitmap, clamped)
    .map((e) => `${e.span.line}:${e.code}`);
};

const spelled = (source: string): (string | null)[] => {
  const { syntax, context, positions } = setUp(source);
  return StaticInitializers.values(syntax, positions.positions).map(
    (value) =>
      PrivateConstSpelling.ofValue(
        context.program,
        StaticInitializers.settle(value, context.program, context.sourceFile),
        value.typeName ?? "",
      )?.text ?? null,
  );
};

describe("StaticInitializerAnalyzer", () => {
  it("rejects arithmetic that would clamp at file scope, in an array and in a scope", () => {
    expect(
      codes(
        [
          "u8 D <- 250;",
          "u8 E <- D + 10;",
          "u8[2] R <- [D, D + 10];",
          "scope S {",
          "    public u8 Q <- D + 6;",
          "}",
        ].join("\n"),
      ),
    ).toEqual(["2:E0910", "3:E0910", "5:E0910"]);
  });

  it("rejects a float fold past its finite range, and not one that fits", () => {
    expect(
      codes("f32 F <- 3.0e38;\nf32 FO <- F * 10.0;\nf32 FW <- F * 0.5;"),
    ).toEqual(["2:E0910"]);
  });

  it("stays silent where the arithmetic fits", () => {
    expect(codes("u8 D <- 250;\nu16 W <- (u16)D + 10;")).toEqual([]);
  });

  it("rejects a variable and a call, which have no value", () => {
    expect(
      codes(
        [
          "mut u32 g <- 4;",
          "bool f() {",
          "    return true;",
          "}",
          "u32 FromVariable <- g;",
          "bool FromCall <- f();",
        ].join("\n"),
      ),
    ).toEqual(["5:E0909", "6:E0909"]);
  });

  it("stays silent for a char-literal const, whose value C has", () => {
    expect(codes("u8 CH <- 'A';\nu8 first <- CH;")).toEqual([]);
  });
});

describe("StaticInitializers", () => {
  it("folds each value, leaving a literal as written", () => {
    expect(
      spelled(
        [
          "u32 A <- 4;",
          "u32 B <- A * 2;",
          "f32 F <- 1.5;",
          "f32 G <- F * 2.0;",
          "bool T <- A > 2;",
          "i64 M <- -9223372036854775807 - 1;",
          "struct P {",
          "    u32 x;",
          "    u32 y;",
          "}",
          "P p <- { x: A + 1, y: 2 };",
        ].join("\n"),
      ),
    ).toEqual(["8", "3.0f32", "true", "(-9223372036854775807LL - 1)", "5"]);
  });

  it("has no spelling for a value that overflows", () => {
    expect(spelled("u8 D <- 250;\nu8 E <- D + 10;")).toEqual([null]);
  });

  it("knows which values read a variable", () => {
    const { syntax, context, positions } = setUp(
      [
        "u32 A <- 4;",
        "u32 B <- A + 1;",
        "u32 L <- A.type_bit_length;",
        "u32 N <- 3 + 4;",
      ].join("\n"),
    );
    expect(
      StaticInitializers.values(syntax, positions.positions).map((value) =>
        StaticInitializers.readsVariable(
          value.value,
          context.program,
          context.sourceFile,
        ),
      ),
    ).toEqual([true, false, false]);
  });

  it("finds the const a value names alone", () => {
    const { syntax, context, positions } = setUp(
      "u8 CH <- 'A';\nu8 first <- CH;\nu8 next <- CH + 1;",
    );
    expect(
      StaticInitializers.values(syntax, positions.positions).map(
        (value) =>
          StaticInitializers.namedConst(
            value.value,
            context.program,
            context.sourceFile,
          )?.name ?? null,
      ),
    ).toEqual(["CH", null]);
  });
  it("rejects an enum or a struct value that reads a variable, not one that names a const", () => {
    expect(
      codes(
        [
          "enum EColor { RED, GREEN }",
          "struct Pt { u32 x; u32 y; }",
          "mut EColor g <- EColor.RED;",
          "mut Pt gp <- {x: 1, y: 2};",
          "EColor K <- EColor.GREEN;",
          "EColor h <- g;",
          "Pt hp <- gp;",
          "EColor k2 <- K;",
        ].join("\n"),
      ),
    ).toEqual(["6:E0909", "7:E0909"]);
  });

  it("names the cast when a cast's value does not fit", () => {
    const { syntax, context, positions, wholeBitmap, clamped } =
      setUp("u8 X <- (u8)300;");
    const [error] = new StaticInitializerAnalyzer(context).analyze(
      syntax,
      positions,
      wholeBitmap,
      clamped,
    );
    expect(error?.code).toBe("E0910");
    expect(error?.message).toContain("the value cast to u8 does not fit it");
  });

  it("reads a scope's const through the scope, as the fold does", () => {
    const { syntax, context, positions } = setUp(
      [
        "scope S {",
        "    public u8 CH <- 'A';",
        "    public u32 LIMIT <- 10;",
        "}",
        "u8 QCH <- S.CH;",
        "u32 QL <- S.LIMIT + 1;",
      ].join("\n"),
    );
    const [qch, ql] = StaticInitializers.values(syntax, positions.positions);
    const { program, sourceFile } = context;
    expect(
      StaticInitializers.namedConst(qch!.value, program, sourceFile)
        ?.fullyQualifiedCName,
    ).toBe("S__CH");
    expect(
      StaticInitializers.readsVariable(ql!.value, program, sourceFile),
    ).toBe(true);
    expect(StaticInitializers.bareNames(ql!.value)).toEqual([]);
  });

  it("writes a header name mixed with a const as C evaluates it", () => {
    const { syntax, context, positions } = setUp(
      ["u32 A <- 4;", "u32 S <- A.type_bit_length + A;"].join("\n"),
    );
    const [value] = StaticInitializers.values(syntax, positions.positions);
    expect(
      StaticInitializers.cText(value!, context.program, context.sourceFile),
    ).toBe("36");
  });

  // ADR-034: a whole-bitmap operation is the known-bits fold's to judge, at
  // the bitmap's width, so only its operands are checked here, each at its
  // own type
  it("checks the operands below a whole-bitmap operation, not the operation", () => {
    expect(
      codes(
        [
          "bitmap8 Plain { LOW[4], HIGH[4] }",
          "u8 A <- 1;",
          "u8 B <- 5;",
          "mut u8 counter <- 0;",
          "Plain wrapped <- A - B;",
          "Plain viaVariable <- counter + 1;",
          "Plain viaCast <- (u32)(A - B) + 1;",
          "u8 narrow <- A - B;",
        ].join("\n"),
      ),
    ).toEqual(["6:E0909", "7:E0910", "8:E0910"]);
  });

  // A conditional with an arm that is a whole-bitmap operation is checked
  // part by part. Given whole, the arm's `0x80000000 | 1` was folded as an
  // `i32` and reported as an overflow the bitmap's 32 bits do not have. The
  // condition's own arithmetic, and an operand below the arm's operation,
  // are still checked. NEGATIVE CONTROL: a conditional into an `i32`, which
  // holds no bitmap operation, is judged whole as before.
  it("checks a conditional's arms apart when one is a whole-bitmap operation", () => {
    expect(
      codes(
        [
          "bitmap32 Wide { LOW[16], HIGH[16] }",
          "u8 A <- 1;",
          "u8 B <- 5;",
          "Wide arm <- (1 = 1) ? 0x80000000 | 1 : 0;",
          "Wide grouped <- (1 = 1) ? 0 : (0x80000000 | 1);",
          "Wide condition <- (2147483647 + 1 > 3) ? 0x80000000 | 1 : 0;",
          "Wide operand <- (1 = 1) ? (u32)(A - B) | 1 : 0;",
          "i32 whole <- (1 = 1) ? 2147483647 + 1 : 0;",
        ].join("\n"),
      ),
    ).toEqual(["6:E0910", "7:E0910", "8:E0910"]);
  });

  // `(u32)(A - B)` overflows u8 in the arithmetic inside the cast, so E0910
  // names the arithmetic; a cast to the type that overflows names the cast
  it("names the arithmetic, not a cast to another type, as what overflows", () => {
    const { syntax, context, positions, wholeBitmap, clamped } = setUp(
      [
        "bitmap8 Plain { LOW[4], HIGH[4] }",
        "u8 A <- 1;",
        "u8 B <- 5;",
        "Plain wider <- (u32)(A - B) + 1;",
        "Plain same <- (u8)(A - B) + 1;",
      ].join("\n"),
    );
    expect(
      new StaticInitializerAnalyzer(context)
        .analyze(syntax, positions, wholeBitmap, clamped)
        .map((e) => e.message.split(": ")[1]),
    ).toEqual([
      "the arithmetic would clamp or wrap (ADR-044)",
      "the value cast to u8 does not fit it (ADR-024, ADR-044)",
    ]);
  });

  // ADR-034 (#2583): a value the known-bits fold does not know is clamped
  // into a bitmap's enum-typed fields at run time, and a clamp is no value
  // a static initializer takes: E0909 there. `BASE >> 8` shifts the bitmap
  // by its width, which #2678 decides. A plain bitmap has no clamp, and
  // `BASE >> 2` is folded
  it("rejects a static of a bitmap with an enum field the fold does not know", () => {
    const { syntax, context, positions, wholeBitmap, clamped } = setUp(
      [
        "enum Mode { Idle, Run, Fault }",
        "bitmap8 Control { Mode MODE[2], COUNT[6] }",
        "bitmap8 Plain { LOW[4], HIGH[4] }",
        "Control BASE <- 0x05;",
        "Plain PLAIN <- 0x05;",
        "Control shifted <- BASE >> 8;",
        "Plain plainShifted <- PLAIN >> 8;",
        "Control halved <- BASE >> 2;",
      ].join("\n"),
    );
    const errors = new StaticInitializerAnalyzer(context).analyze(
      syntax,
      positions,
      wholeBitmap,
      clamped,
    );
    expect(errors.map((e) => `${e.span.line}:${e.code}`)).toEqual(["6:E0909"]);
    expect(errors[0]?.message).toContain(
      "cnx does not know the result of '>>' in 'BASE >> 8', so not the bits it puts in the enum-typed fields of 'Control'",
    );
  });

  // The reason names the operand the fold knows nothing of: an `f64`
  // const, which is not converted, so nothing is known of the quotient
  it("names the operand of a static the fold does not know", () => {
    const { syntax, context, positions, wholeBitmap, clamped } = setUp(
      [
        "enum Mode { Idle, Run, Fault }",
        "bitmap8 Control { Mode MODE[2], COUNT[6] }",
        "f64 ONE <- 1.0;",
        "Control divided <- 0xFF / ONE;",
      ].join("\n"),
    );
    const [error] = new StaticInitializerAnalyzer(context).analyze(
      syntax,
      positions,
      wholeBitmap,
      clamped,
    );
    expect(error?.code).toBe("E0909");
    expect(error?.message).toContain(
      "cnx does not know 'ONE' in '0xFF / ONE', so not the bits",
    );
  });

  // ADR-044, one test for a `u8` and a bitmap: a `+`, `-`, `*` or `<<` in a
  // static that settles on a header value cnx cannot read is E0909. A
  // whole-bitmap operation is checked operand by operand, and no operand is
  // its arithmetic, so the test is asked of the whole value. Line 7 fixes
  // MODE, so it is this E0909 and not the enum-typed field's.
  // NEGATIVE CONTROL: lines 8 and 9 have no operator that can clamp or wrap,
  // and line 10 is known.
  it("rejects a static bitmap's arithmetic over a macro cnx cannot read, as a u8's", () => {
    const { syntax, context, positions, wholeBitmap, clamped } = setUp(
      [
        "enum Mode { Idle, Run, Fault }",
        "bitmap8 Control { Mode MODE[2], COUNT[6] }",
        "bitmap8 Plain { LOW[4], HIGH[4] }",
        "u8 integer <- (RAW << 2) + 1;",
        "Plain sum <- (RAW << 2) + 1;",
        "Plain link <- (1 + 2) | RAW;",
        "Control typed <- (RAW << 2) + 0x01;",
        "Plain masked <- RAW | 0x01;",
        "Control fixed <- (RAW & 0xFC) | 0x01;",
        "Plain folded <- (1 + 2) | 0x10;",
      ].join("\n"),
      UNREAD,
    );
    const errors = new StaticInitializerAnalyzer(context).analyze(
      syntax,
      positions,
      wholeBitmap,
      clamped,
    );
    expect(errors.map((e) => `${e.span.line}:${e.code}`)).toEqual([
      "4:E0909",
      "5:E0909",
      "6:E0909",
      "7:E0909",
    ]);
    expect(errors[0]?.message).toContain(
      "cnx cannot read its value to check the arithmetic does not clamp or wrap (ADR-044)",
    );
    // The bitmap's message is the `u8`'s
    expect(errors[1]?.message).toBe(errors[0]?.message);
    expect(errors[3]?.message).toBe(errors[0]?.message);
  });

  // A static conditional settles on the arm a condition cnx knows selects,
  // for a bitmap as for a `u8`: the arm it does not select is not what the
  // value comes from. Each initializer is given to both, and both answer
  // alike. The last has a condition cnx cannot read.
  it.each([
    ["(1 = 1) ? 1 + 2 : RAW | 0x01", false],
    ["(1 = 1) ? 1 + 2 : RAW", false],
    ["(1 = 1) ? 0x01 : (RAW << 2) + 1", false],
    ["(1 = 0) ? (RAW << 2) + 1 : 0x01", false],
    ["(1 = 1) ? RAW | 0x01 : 1 + 2", true],
    ["(1 = 0) ? 1 + 2 : RAW | 0x01", true],
    ["(1 = 1) ? (RAW << 2) + 1 : 0", true],
    ["(RAW = 1) ? 1 + 2 : 0x01", true],
  ])("settles a static conditional as a u8's does: %s", (value, rejected) => {
    expect(
      codes(
        [
          "bitmap8 Plain { LOW[4], HIGH[4] }",
          `u8 integer <- ${value};`,
          `Plain bitmap <- ${value};`,
        ].join("\n"),
        UNREAD,
      ),
    ).toEqual(rejected ? ["2:E0909", "3:E0909"] : []);
  });

  // The arm a known condition does not select may hold an enum-typed
  // field's bits cnx knows, and arithmetic over a macro it cannot read:
  // neither is what the value comes from
  it("accepts a static of an enum-typed bitmap whose unselected arm reads a macro", () => {
    expect(
      codes(
        [
          "enum Mode { Idle, Run, Fault }",
          "bitmap8 Control { Mode MODE[2], COUNT[6] }",
          "Control arms <- (1 = 1) ? 1 + 4 : ((RAW << 2) + 1) | 0x01;",
        ].join("\n"),
        UNREAD,
      ),
    ).toEqual([]);
  });

  // What is below an arm a known condition does not select stays
  // unselected. Only this test gives the analyzer a conditional inside a
  // conditional: 2.1 rejects one (E0710) at an earlier stage.
  it("keeps what is below an unselected arm unselected", () => {
    expect(
      codes(
        [
          "bitmap8 Plain { LOW[4], HIGH[4] }",
          "Plain below <- (1 = 1) ? 1 + 2 : ((1 = 1) ? (RAW << 2) + 1 : 0);",
          "Plain taken <- (1 = 0) ? 1 + 2 : ((1 = 1) ? (RAW << 2) + 1 : 0);",
        ].join("\n"),
        UNREAD,
      ),
    ).toEqual(["3:E0909"]);
  });

  // A value past `i32` beside the macro: the whole value, folded with no
  // type, would be an overflow of `i32` that hides the macro
  it("rejects arithmetic over a macro beside a value past i32", () => {
    expect(
      codes(
        [
          "bitmap32 Wide { LOW[16], HIGH[16] }",
          "Wide top <- (0x80000000 | 1) + RAW;",
          "Wide arm <- (1 = 1) ? (0x80000000 | 1) + RAW : 0;",
          "Wide known <- (0x80000000 | 1) + 1;",
        ].join("\n"),
        UNREAD,
      ),
    ).toEqual(["2:E0909", "3:E0909"]);
  });

  // The enum-typed field's E0909 names each operand the fold knows nothing
  // of once: the arms of a conditional share one entry
  it.each([
    ["(1 = 1) ? RAW & 0x03 : OTHER & 0x03", "'RAW', 'OTHER'"],
    ["(1 = 1) ? RAW & 0x03 : RAW & 0x01", "'RAW'"],
    ["(RAW & 0x01) | (RAW & 0x02)", "'RAW'"],
  ])("names the operands of both arms once: %s", (value, named) => {
    const { syntax, context, positions, wholeBitmap, clamped } = setUp(
      [
        "enum Mode { Idle, Run, Fault }",
        "bitmap8 Control { Mode MODE[2], COUNT[6] }",
        `Control arms <- ${value};`,
      ].join("\n"),
      UNREAD,
    );
    const errors = new StaticInitializerAnalyzer(context).analyze(
      syntax,
      positions,
      wholeBitmap,
      clamped,
    );
    expect(errors.map((e) => `${e.span.line}:${e.code}`)).toEqual(["3:E0909"]);
    expect(errors[0]?.message).toContain(
      `cnx does not know ${named} in '${value}', so not the bits it puts in the enum-typed fields of 'Control'`,
    );
  });

  // A conditional is placed once and judged arm by arm: an arm whose
  // enum-typed field the fold does not know is E0909, whichever arm it is
  it.each([
    "(1 = 1) ? BASE >> 8 : ((BASE >> 8) & 0xFC) | 0x01",
    "(1 = 1) ? ((BASE >> 8) & 0xFC) | 0x01 : BASE >> 8",
  ])("keeps the enum-typed field's reason for a conditional: %s", (value) => {
    const { syntax, context, positions, wholeBitmap, clamped } = setUp(
      [
        "enum Mode { Idle, Run, Fault }",
        "bitmap8 Control { Mode MODE[2], COUNT[6] }",
        "Control BASE <- 0x05;",
        `Control arms <- ${value};`,
      ].join("\n"),
    );
    const errors = new StaticInitializerAnalyzer(context).analyze(
      syntax,
      positions,
      wholeBitmap,
      clamped,
    );
    expect(errors.map((e) => `${e.span.line}:${e.code}`)).toEqual(["4:E0909"]);
    expect(errors[0]?.message).toContain(
      "so not the bits it puts in the enum-typed fields of 'Control'",
    );
  });
});
