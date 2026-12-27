/**
 * Unit tests for OperatorOperandAnalyzer
 * Tests detection of arithmetic, bitwise, shift and relational operators
 * applied to an essentially Boolean operand
 * (MISRA C:2012 Rule 10.1, Issue #1183).
 */
import { describe, it, expect } from "vitest";
import OperatorOperandAnalyzer from "../../../../../cnx/TRANSPILE/1-Analyze/OperatorOperandAnalyzer";
import testAnalysisContextFor from "./testAnalysisContextFor";
import SymbolTable from "../../../../../cnx/PARSE/3-Declare/SymbolTable";
import HeaderParser from "../../../../../cnx/PARSE/2-Parse/HeaderParser";
import CResolver from "../../../../../cnx/PARSE/3-Declare/c/index";
import testOperandType from "../../../../../cnx/types/__testUtils__/testOperandType";
import TestSourceSpan from "../../../../../cnx/types/__testUtils__/testSourceSpan";
import ESourceLanguage from "../../../../../cnx/utils/types/ESourceLanguage";
import type IOperandType from "../../../../../cnx/types/IOperandType";
import ValuePositions from "../../../../../cnx/TRANSPILE/1-Analyze/helpers/ValuePositions";

function analyze(source: string) {
  const { syntax, context } = testAnalysisContextFor(source, {
    cppMode: false,
  });
  return new OperatorOperandAnalyzer(context).analyze(
    syntax,
    ValuePositions.of(syntax, context),
  );
}

/** Wrap a statement in a function with two bool locals and an integer local. */
function inMain(statement: string) {
  return `
    void main() {
      bool a <- true;
      bool b <- false;
      u8 n <- 1;
      ${statement}
    }
  `;
}

describe("OperatorOperandAnalyzer", () => {
  describe("bool operands of guarded operators (rejected)", () => {
    it.each([
      ["+", "bool c <- a + b;"],
      ["-", "bool c <- a - b;"],
      ["*", "bool c <- a * b;"],
      ["/", "bool c <- a / b;"],
      ["%", "bool c <- a % b;"],
    ])("rejects arithmetic operator %s on two bools", (operator, statement) => {
      const errors = analyze(inMain(statement));
      expect(errors).toHaveLength(1);
      expect(errors[0].code).toBe("E0807");
      expect(errors[0].message).toBe(
        `Operator '${operator}' is not valid on a bool`,
      );
    });

    it.each([
      ["&", "bool c <- a & b;"],
      ["|", "bool c <- a | b;"],
      ["^", "bool c <- a ^ b;"],
    ])("rejects bitwise operator %s on two bools", (operator, statement) => {
      const errors = analyze(inMain(statement));
      expect(errors).toHaveLength(1);
      expect(errors[0].message).toContain(`Operator '${operator}'`);
    });

    it.each([
      ["<<", "u8 c <- a << 1;"],
      [">>", "u8 c <- a >> 1;"],
    ])("rejects shift operator %s on a bool", (operator, statement) => {
      const errors = analyze(inMain(statement));
      expect(errors).toHaveLength(1);
      expect(errors[0].message).toContain(`Operator '${operator}'`);
    });

    // Boolean values are not ordered, so relational comparison is meaningless.
    it.each([
      ["<", "bool c <- (a < b);"],
      [">", "bool c <- (a > b);"],
      ["<=", "bool c <- (a <= b);"],
      [">=", "bool c <- (a >= b);"],
    ])("rejects relational operator %s on two bools", (operator, statement) => {
      const errors = analyze(inMain(statement));
      expect(errors).toHaveLength(1);
      expect(errors[0].message).toContain(`Operator '${operator}'`);
    });

    it.each([
      ["-", "i8 c <- -a;"],
      ["~", "bool c <- ~a;"],
    ])("rejects prefix operator %s on a bool", (operator, statement) => {
      const errors = analyze(inMain(statement));
      expect(errors).toHaveLength(1);
      expect(errors[0].message).toContain(`Operator '${operator}'`);
    });

    // Every shape a Boolean operand can take, each reported exactly once: the
    // count also pins that a two-bool operator reports per operator, not per
    // operand.
    it.each([
      ["a bool mixed with an integer operand", "u8 c <- a + n;"],
      ["a bool on the right-hand side of an integer", "u8 c <- n * a;"],
      ["true/false literal operands", "bool c <- true + false;"],
      ["a negation result used as an operand", "u8 c <- !a + n;"],
      ["a parenthesised bool operand", "u8 c <- (a) + n;"],
      ["both operands bool, reported once", "bool c <- a / b;"],
    ])("rejects %s", (_label, statement) => {
      const errors = analyze(inMain(statement));
      expect(errors).toHaveLength(1);
      expect(errors[0].code).toBe("E0807");
    });

    // Issue #1183 review: a comparison or logical result is a bool that no
    // declaration names. It is well-formed on its own, so the parent arithmetic
    // operator is the only place its misuse can be reported. `n / (a && b)`
    // reached the binary and died with SIGFPE.
    it.each([
      ["logical and", "u8 c <- n / (a && b);"],
      ["logical or", "u8 c <- n / (a || b);"],
      ["equality", "u8 c <- n / (a = b);"],
      ["relational", "u8 c <- n / (n < 2);"],
      ["negation", "u8 c <- n / !a;"],
      ["comparison as a left operand", "u8 c <- (n < 2) + n;"],
    ])(
      "rejects a bool-valued %s expression as an operand",
      (_label, statement) => {
        const errors = analyze(inMain(statement));
        expect(errors).toHaveLength(1);
        expect(errors[0].code).toBe("E0807");
      },
    );

    it("reports each offending operator in a chain", () => {
      const errors = analyze(inMain("bool c <- a + b + a;"));
      expect(errors).toHaveLength(2);
    });

    it("names a relational chain's bool and suggests its adjacent pairs (#1373)", () => {
      const errors = analyze(
        inMain(
          "u8 m <- 2;\n      u8 k <- 3;\n      bool c <- n < m <= k < n;\n      bool d <- n < m < a;",
        ),
      );
      expect(errors.map((e) => e.message)).toEqual([
        "'n < m <= k' compares the bool 'n < m' with 'k'",
        "'n < m < a' compares the bool 'n < m' with 'a'",
      ]);
      expect(errors.map((e) => e.helpText)).toEqual([
        "MISRA C:2012 Rule 10.1: did you mean '(n < m) && (m <= k) && (k < n)'?",
        "MISRA C:2012 Rule 10.1: a bool is not a number.",
      ]);
    });

    it("reports the position of the offending operand", () => {
      const errors = analyze(inMain("bool c <- a / b;"));
      expect(errors[0].span.line).toBeGreaterThan(0);
      expect(errors[0].span.column).toBeGreaterThanOrEqual(0);
    });

    it("carries help text naming the rule and the valid operators", () => {
      const errors = analyze(inMain("bool c <- a + b;"));
      expect(errors[0].helpText).toContain("Rule 10.1");
      expect(errors[0].helpText).toContain("&&");
    });
  });

  describe("operators that remain valid on a bool (accepted)", () => {
    it.each([
      ["logical and", "bool c <- a && b;"],
      ["logical or", "bool c <- a || b;"],
      ["negation", "bool c <- !a;"],
      ["equality", "bool c <- (a = b);"],
      ["inequality", "bool c <- (a != b);"],
      ["plain assignment", "a <- b;"],
      ["negating assignment", "a <- !a;"],
    ])("accepts %s", (_label, statement) => {
      expect(analyze(inMain(statement))).toHaveLength(0);
    });

    it("accepts a bool comparison as a controlling expression", () => {
      expect(analyze(inMain("if (a = true) { n <- 2; }"))).toHaveLength(0);
    });

    // The same shapes as a bool VALUE remain legal -- the operand position is
    // what is forbidden, not the expression itself.
    it.each([
      ["logical and", "bool c <- a && b;"],
      ["logical or", "bool c <- a || b;"],
      ["equality", "bool c <- (a = b);"],
      ["relational on integers", "bool c <- (n < 2);"],
      ["negation", "bool c <- !a;"],
    ])(
      "accepts a bool-valued %s expression as a value",
      (_label, statement) => {
        expect(analyze(inMain(statement))).toHaveLength(0);
      },
    );

    it("accepts arithmetic on integers", () => {
      expect(analyze(inMain("u8 c <- n + n;"))).toHaveLength(0);
    });

    it("accepts arithmetic on integers compared with a relational operator", () => {
      expect(analyze(inMain("bool c <- (n < 2);"))).toHaveLength(0);
    });
  });

  // ADR-024: `t op<- e` is the operation `t op e`, whose left operand reads
  // the target, so both halves are this rule's operands (Issue #1183 review),
  // and a bool target is E0807 as in `a <- a + true`. The operator is named
  // as written, and a target's help writes the flip out.
  describe("compound assignment (Issue #1183 review)", () => {
    it("rejects a compound assignment to a bool target", () => {
      const errors = analyze(inMain("a +<- true;"));
      expect(errors.map((e) => [e.code, e.message, e.helpText])).toEqual([
        [
          "E0807",
          "Operator '+<-' is not valid on a bool",
          "MISRA C:2012 Rule 10.1: a bool is not a number. To flip it, use 'a <- !a'.",
        ],
      ]);
    });

    it.each(["+<-", "-<-", "*<-", "/<-", "&<-", "|<-", "^<-"])(
      "rejects compound operator %s on a bool target",
      (operator) => {
        const errors = analyze(inMain(`a ${operator} true;`));
        expect(errors).toHaveLength(1);
        expect(errors[0].code).toBe("E0807");
        expect(errors[0].message).toContain(`'${operator}'`);
      },
    );

    it("rejects a bool on the right-hand side of a compound assignment", () => {
      const errors = analyze(inMain("n +<- a;"));
      expect(errors).toHaveLength(1);
      expect(errors[0].code).toBe("E0807");
      expect(errors[0].message).toContain("'+<-'");
    });

    it("matches the binary form it is equivalent to", () => {
      const compound = analyze(inMain("n +<- a;"));
      const binary = analyze(inMain("n <- n + a;"));
      expect(compound).toHaveLength(1);
      expect(binary).toHaveLength(1);
      expect(compound[0].code).toBe(binary[0].code);
    });

    it("accepts plain assignment to a bool", () => {
      expect(analyze(inMain("a <- true;"))).toHaveLength(0);
    });

    it("accepts a compound assignment between integers", () => {
      expect(analyze(inMain("n +<- 1;"))).toHaveLength(0);
    });

    it("names an array element target as written, so the fix can be pasted back", () => {
      const errors = analyze(`
        bool[2] flags;
        void main() { flags[0] +<- true; }
      `);
      expect(errors).toHaveLength(1);
      expect(errors[0].code).toBe("E0807");
      expect(errors[0].helpText).toContain("'flags[0] <- !flags[0]'");
    });
  });

  // Issue #1183 review: an operand carrying a postfix op used to be classified
  // as not-Boolean, leaving the divide-by-zero hazard reachable.
  describe("postfix operands", () => {
    it("rejects arithmetic on a bool array element", () => {
      const errors = analyze(`
        bool[2] flags;
        void main() { u8 c <- flags[0] / flags[1]; }
      `);
      expect(errors).toHaveLength(1);
      expect(errors[0].code).toBe("E0807");
    });

    it("rejects arithmetic on a scope member reached through this", () => {
      const errors = analyze(`
        scope S {
          bool ready <- true;
          public u8 go() { return this.ready + 1; }
        }
      `);
      expect(errors).toHaveLength(1);
      expect(errors[0].code).toBe("E0807");
    });

    it("treats this.member and the bare member the same way", () => {
      const qualified = analyze(`
        scope S {
          bool ready <- true;
          public u8 go() { return this.ready + 1; }
        }
      `);
      const bare = analyze(`
        scope S {
          bool ready <- true;
          public u8 go() { return ready + 1; }
        }
      `);
      expect(qualified).toHaveLength(bare.length);
    });

    // Audit: stripping every dimension at once is correct only for
    // a 1-D array. Each subscript must remove exactly one dimension.
    it.each([
      [
        "2-D fully indexed",
        "bool[2][3] flags;",
        "u8 c <- flags[0][1] / flags[1][2];",
      ],
      [
        "3-D fully indexed",
        "bool[2][3][4] flags;",
        "u8 c <- flags[0][1][2] + flags[1][2][3];",
      ],
    ])("rejects arithmetic on %s bool elements", (_label, decl, statement) => {
      const errors = analyze(`${decl}\nvoid main() { ${statement} }`);
      expect(errors).toHaveLength(1);
      expect(errors[0].code).toBe("E0807");
    });

    it("rejects a compound assignment to a 2-D bool element, naming it", () => {
      const errors = analyze(`
        bool[2][3] flags;
        void main() { flags[0][1] +<- true; }
      `);
      expect(errors[0].code).toBe("E0807");
      expect(errors[0].helpText).toContain("'flags[0][1] <- !flags[0][1]'");
    });

    it("reports a partially indexed bool array as an array, not a bool", () => {
      // flags[0] on a bool[2][3] is bool[3] -- an array, not a bool (#1191)
      const errors = analyze(`
        bool[2][3] flags;
        void main() { u8 c <- flags[0] / flags[1]; }
      `);
      expect(errors.map((e) => [e.code, e.message])).toEqual([
        ["E0925", "Operator '/' is not valid on an array"],
      ]);
    });

    it("does not flag an integer array element", () => {
      const errors = analyze(`
        u8[2] values;
        void main() { u8 c <- values[0] + values[1]; }
      `);
      expect(errors).toHaveLength(0);
    });

    it("rejects a compound assignment through this.member", () => {
      const errors = analyze(`
        scope S {
          bool ready <- true;
          public void go() { this.ready +<- true; }
        }
      `);
      expect(errors).toHaveLength(1);
      expect(errors[0].code).toBe("E0807");
    });

    it("rejects arithmetic on a global.member bool", () => {
      const errors = analyze(`
        bool ready <- true;
        scope S {
          public u8 go() { return global.ready + 1; }
        }
      `);
      expect(errors).toHaveLength(1);
      expect(errors[0].code).toBe("E0807");
    });

    it("does not flag a subscript into a non-array bool", () => {
      // `flag[0]` is a bit index, not an element of a declared array type.
      const errors = analyze(inMain("u8 c <- a[0] + n;"));
      expect(errors).toHaveLength(0);
    });

    it("does not flag a member of an unknown struct type", () => {
      const errors = analyze(`
        void main() { u8 c <- unknown.field + 1; }
      `);
      expect(errors).toHaveLength(0);
    });

    it("rejects a ternary whose arms are bool", () => {
      const errors = analyze(inMain("u8 c <- n / ((n < 2) ? a : b);"));
      expect(errors).toHaveLength(1);
      expect(errors[0].code).toBe("E0807");
    });

    it("accepts a ternary with integer arms", () => {
      expect(analyze(inMain("u8 c <- n / ((n < 5) ? 2 : 3);"))).toHaveLength(0);
    });

    it("does not flag a call whose return type is not bool", () => {
      const errors = analyze(`
        u8 get() { return 1; }
        void main() { u8 c <- get() + 1; }
      `);
      expect(errors).toHaveLength(0);
    });

    it("does not flag a call to an unknown function", () => {
      // Unresolvable stays permitted: rejecting what cannot be proven bool
      // would fail valid code that calls into C.
      const errors = analyze("void main() { u8 c <- unknownFn() + 1; }");
      expect(errors).toHaveLength(0);
    });
  });

  describe("scope resolution", () => {
    it("does not flag a same-named integer in another function", () => {
      const errors = analyze(`
        void first() {
          bool value <- true;
          bool other <- false;
          bool c <- value && other;
        }
        void second() {
          u8 value <- 1;
          u8 c <- value + 1;
        }
      `);
      expect(errors).toHaveLength(0);
    });

    it("resolves a bool shadowing an outer integer of the same name", () => {
      const errors = analyze(`
        void main() {
          u8 value <- 1;
          {
            bool value <- true;
            u8 c <- value + 1;
          }
        }
      `);
      expect(errors).toHaveLength(1);
      expect(errors[0].code).toBe("E0807");
    });

    it("flags a bool parameter used in arithmetic", () => {
      const errors = analyze(`
        void go(bool flag) {
          u8 c <- flag + 1;
        }
      `);
      expect(errors).toHaveLength(1);
    });

    it("flags a global bool used in arithmetic inside a function", () => {
      const errors = analyze(`
        bool ready <- false;
        void main() {
          u8 c <- ready + 1;
        }
      `);
      expect(errors).toHaveLength(1);
    });

    it("returns no errors for a program with no bool operands", () => {
      expect(analyze("void main() { u8 c <- 1 + 2; }")).toHaveLength(0);
    });
  });
});

// #1991: read off 1.2's syntax, so which operand a report names is asserted
// by where it lands.
describe("OperatorOperandAnalyzer -- reports the bool operand", () => {
  const where = (line: string) => {
    const { syntax, context } = testAnalysisContextFor(
      `void main() {\n    bool f <- true;\n    u8 n <- 1;\n${line}\n}`,
      { cppMode: false },
    );
    return new OperatorOperandAnalyzer(context)
      .analyze(syntax, ValuePositions.of(syntax, context))
      .map((e) => [e.code, e.span.line, e.span.column]);
  };

  it.each([
    ["on the left", "    u8 r <- f + n;", 12],
    ["on the right", "    u8 r <- n + f;", 16],
  ])("names the bool %s", (_side, line, column) => {
    expect(where(line)).toEqual([["E0807", 4, column]]);
  });
});

// #1191: each operator takes a set of operand types; anything else is E0925
describe("OperatorOperandAnalyzer -- operands outside the operator's set", () => {
  const PRELUDE = `
    enum EMode { IDLE, RUN }
    struct Point { u8 x; }
    bitmap8 Flags { a, b, c, d, e, f, g, h }
    Flags fl;
    u8[3] row;
    u8[2][3] grid;
    Point p;
    string<4> s <- "ab";
  `;
  const run = (body: string) =>
    analyze(
      `${PRELUDE} void main() { f32 k <- 1.5; EMode m <- EMode.RUN; u8 n <- 1; mut u8 t <- 0; ${body} }`,
    ).map((e) => [e.code, e.message]);

  it.each([
    ["a whole array", "u8 r <- row + 1;", "+", "an array"],
    ["a partly indexed array", "u8 r <- grid[0] + grid[1];", "+", "an array"],
    ["a struct", "u8 r <- p + 1;", "+", "a struct"],
    ["a string under -", "string<8> r <- s - s;", "-", "a string"],
    ["a float under <<", "u32 r <- k << 1;", "<<", "a float"],
    ["a float under &", "u32 r <- k & 1;", "&", "a float"],
    ["a float under unary ~", "u32 r <- ~k;", "~", "a float"],
    ["a float as a shift amount", "u32 r <- 1 << k;", "<<", "a float"],
    ["an enum under +", "u8 r <- m + 1;", "+", "an enum"],
    ["a char literal under *", "u8 r <- n * 'A';", "*", "a char"],
    ["an array in a compound value", "t +<- row;", "+<-", "an array"],
  ])("rejects %s", (_label, body, operator, noun) => {
    expect(run(body)).toEqual([
      ["E0925", `Operator '${operator}' is not valid on ${noun}`],
    ]);
  });

  it.each([
    ["an element", "u8 r <- grid[0][1] + row[2];"],
    ["a field", "u8 r <- p.x + 1;"],
    ["a whole bitmap (ADR-034)", "u8 r <- fl + 1;"],
    ["string concatenation", "string<8> r <- s + s;"],
    ["float arithmetic", "f32 r <- k * 2.0;"],
    ["float comparison", "bool r <- k < 2.0;"],
    ["enum comparison", "bool r <- m < EMode.RUN;"],
    ["char plus an integer", "u8 r <- 'A' + n;"],
    ["a bit range", "u8 r <- n[0, 4] + 1;"],
    ["unsuffixed literals", "u8 r <- ~5 + (3 << 1);"],
  ])("takes %s", (_label, body) => {
    expect(run(body)).toEqual([]);
  });

  it("leaves a whole-array compound target to E0857", () => {
    expect(run("row +<- 1;")).toEqual([]);
  });

  describe("a compound operator on a field typed by an enum (ADR-034, #2583)", () => {
    const fields = (body: string) =>
      analyze(
        `enum Mode { Idle, Run, Fault }
         bitmap8 Control { Mode MODE[2], COUNT[6] }
         void g(mut Control c, bool flag) { ${body} }`,
      ).map((e) => [e.code, e.message, e.helpText]);

    it.each(["+<-", "-<-", "*<-", "|<-", "&<-", "<<<-"])(
      "is E0925 under %s, as an enum operand",
      (operator) => {
        expect(fields(`c.MODE ${operator} 1;`)).toEqual([
          [
            "E0925",
            `Operator '${operator}' is not valid on an enum: field 'c.MODE' holds a 'Mode'`,
            "MISRA C:2012 Rule 10.1: an enum is not a number (ADR-017). Assign the field a member of 'Mode' instead, e.g. c.MODE <- Mode.<member>.",
          ],
        ]);
      },
    );

    it("judges it as `c.MODE + flag`, its target the left operand", () => {
      expect(fields("c.MODE +<- flag;").map(([code]) => code)).toEqual([
        "E0925",
      ]);
    });

    it("leaves a field with no enum to E0857", () => {
      expect(fields("c.COUNT +<- 1;")).toEqual([]);
    });

    it("takes a compound operator on the whole bitmap", () => {
      expect(fields("c +<- 1;")).toEqual([]);
    });
  });

  it("takes an unsized string parameter under + and <, not under -", () => {
    const codes = (body: string) =>
      analyze(`void g(string p) { ${body} }`).map((e) => [e.code, e.message]);
    expect(codes('string<8> r <- p + "a";')).toEqual([]);
    // ADR-045 (#1956): a string is ordered by content
    expect(codes("bool r <- p < p;")).toEqual([]);
    expect(codes("string<8> r <- p - p;")).toEqual([
      ["E0925", "Operator '-' is not valid on a string"],
    ]);
  });

  describe("a C string (ADR-046, #2348)", () => {
    const codes = (body: string) =>
      analyze(
        `mut string<8> h <- "ab"; void g() { mut cstring c <- h; cstring e <- h; ${body} }`,
      ).map((e) => [e.code, e.message, e.helpText]);
    const HELP =
      "ADR-046: a C string is a C pointer, and cnx has no pointer arithmetic (ADR-006). Pass it whole to the C functions that take it.";

    it.each([
      ["+", "u32 d <- (u32)(c + 1);"],
      ["+", "u32 d <- (u32)(1 + c);"],
      ["-", "u32 d <- (u32)(c - 1);"],
      ["*", "u32 d <- (u32)(c * 2);"],
      ["&", "u32 d <- (u32)(c & 1);"],
      ["<<", "u32 d <- (u32)(c << 1);"],
      ["-", "u32 d <- (u32)(-c);"],
      ["~", "u32 d <- (u32)(~c);"],
      ["+<-", "c +<- 1;"],
    ])("rejects one under %s: %s", (operator, body) => {
      expect(codes(body)).toEqual([
        ["E0925", `Operator '${operator}' is not valid on a C string`, HELP],
      ]);
    });

    it("tells E0810 only the comparisons take one", () => {
      const cstring: IOperandType = {
        ...testOperandType("cstring"),
        category: "none",
      };
      const admits = (operator: string) =>
        OperatorOperandAnalyzer.admits(operator, cstring);
      expect(["<", ">=", "+", "-", "&", "<<"].map(admits)).toEqual([
        true,
        true,
        false,
        false,
        false,
        false,
      ]);
    });

    it("leaves an operator on a C++ class to the class", () => {
      const address: IOperandType = {
        ...testOperandType("Address"),
        category: "none",
      };
      const takes = (operand: IOperandType) =>
        ["+", "&", "<<"].map((operator) =>
          OperatorOperandAnalyzer.admits(operator, operand),
        );
      expect(takes({ ...address, cppClass: true })).toEqual([true, true, true]);
      // Control: a value with no category is no number
      expect(takes(address)).toEqual([false, false, false]);
    });

    it("takes one under the comparisons (ADR-045)", () => {
      expect(codes("bool r <- c < e;")).toEqual([]);
      expect(codes("bool r <- c >= e;")).toEqual([]);
    });
  });

  // On a value that is no array a subscript is a bit index (ADR-007), and none
  // of the three has bits to index
  describe("a subscript on a C string, a handle or a struct (#1609)", () => {
    /** A header's handle, whose struct it does not define, and a struct of its own */
    const HEADER = [
      "typedef struct Port Port;",
      "Port *port_open(void);",
      "void port_close(Port *port);",
      "typedef struct { struct { int x; } inner; } outer_t;",
      "extern outer_t g_outer;",
    ].join("\n");
    const subscripts = (source: string) => {
      const symbolTable = new SymbolTable();
      const header = HeaderParser.parseC(HEADER).syntax;
      symbolTable.addCSymbols(
        CResolver.resolve(header!, "ports.h", symbolTable).symbols,
      );
      const { syntax, context } = testAnalysisContextFor(source, {
        cppMode: false,
        symbolTable,
      });
      return new OperatorOperandAnalyzer(context).analyzeSubscripts(syntax);
    };
    const DECLARED = `struct Pair { u8 low; }
      scope Display { public struct Config { u8 level; } }
      Pair whole <- { low: 1 };
      mut Pair[2] pairs;
      mut Port port;
      mut Port[2] ports;
      cstring text <- "a";
      mut cstring[2] words;
      mut u8 flags <- 0;
      mut u8[4] row;
      mut string<8> name <- "a";
      Display.Config config <- { level: 1 };`;
    const inBody = (body: string) =>
      subscripts(`${DECLARED} void f() { ${body} }`).map((e) => [
        e.code,
        e.message,
        e.helpText,
      ]);
    const CSTRING =
      "ADR-046: a C string is the pointer, not its characters. Pass it whole to the C functions that take it.";
    const HANDLE =
      "ADR-030: no header defines the struct an opaque handle points to, so it has no elements. Pass it whole to the C functions that take it.";
    const STRUCT =
      "ADR-007: a struct's members are named, not indexed. Use one of its fields.";

    it.each([
      [
        "a C string",
        "u32 r <- (u32)text[1];",
        "Subscript 'text[1]' is not valid on a C string: 'text' is a 'cstring'",
        CSTRING,
      ],
      [
        "an element of an array of them",
        "u32 r <- (u32)words[0][1];",
        "Subscript 'words[0][1]' is not valid on a C string: 'words[0]' is a 'cstring'",
        CSTRING,
      ],
      [
        "a handle",
        "u32 r <- (u32)port[0];",
        "Subscript 'port[0]' is not valid on an opaque handle: 'port' is a 'Port'",
        HANDLE,
      ],
      [
        "a struct",
        "u32 r <- (u32)whole[0];",
        "Subscript 'whole[0]' is not valid on a struct: 'whole' is a 'Pair'",
        STRUCT,
      ],
      [
        "a scope's struct, by its cnx name (#2362)",
        "u32 r <- (u32)config[0];",
        "Subscript 'config[0]' is not valid on a struct: 'config' is a 'Display.Config'",
        STRUCT,
      ],
      [
        "a struct its header gives no name",
        "u32 r <- (u32)g_outer.inner[0];",
        "Subscript 'g_outer.inner[0]' is not valid on a struct",
        STRUCT,
      ],
      [
        "a target",
        "pairs[1][0, 8] <- 1;",
        "Subscript 'pairs[1][0, 8]' is not valid on a struct: 'pairs[1]' is a 'Pair'",
        STRUCT,
      ],
      [
        "the first of two on one value",
        "u32 r <- (u32)text[0, 8][9];",
        "Subscript 'text[0, 8]' is not valid on a C string: 'text' is a 'cstring'",
        CSTRING,
      ],
      [
        "a value read through global.",
        "u32 r <- (u32)global.text[0];",
        "Subscript 'global.text[0]' is not valid on a C string: 'global.text' is a 'cstring'",
        CSTRING,
      ],
    ])("rejects one on %s", (_label, body, message, help) => {
      expect(inBody(body)).toEqual([["E0925", message, help]]);
    });

    it("reports the chain, about the variable it starts at", () => {
      const source = `struct Pair { u8 low; } mut Pair[2] pairs;
void f() { u8 r <- pairs[1][0].low; }`;
      const [error] = subscripts(source);
      expect([error.span.line, error.span.column]).toEqual([2, 19]);
      expect(error.declaredAt).toMatchObject({ line: 1 });
    });

    it.each([
      ["an element of an array of structs", "u8 r <- pairs[1].low;"],
      ["an element of an array of handles", "port_close(ports[0]);"],
      ["an element of an array of C strings", "words[0] <- words[1];"],
      ["the whole values", "port_close(port); words[0] <- text;"],
      ["a bit of an integer", "bool r <- flags[2];"],
      ["a bit of an element", "row[1][3] <- true;"],
      ["a bit of a struct's field", "bool r <- whole.low[3];"],
      ["a character of a string", "char r <- name[0];"],
      ["a type's name, which is E0897's", "u8 r <- Pair[0];"],
    ])("leaves %s", (_label, body) => {
      expect(inBody(body)).toEqual([]);
    });
  });

  it.each([
    ["a string beside an integer", "u32 r <- (u32)(s + 1);", "s"],
    ["an integer beside a string", "u32 r <- (u32)(2 + s);", "s"],
    ["a literal beside an integer", 'u32 r <- (u32)("ab" + n);', '"ab"'],
  ])("rejects %s under + (ADR-045, #2348)", (_label, body, at) => {
    const source = `string<4> s <- "ab"; void main() { u8 n <- 1; ${body} }`;
    const errors = analyze(source);
    expect(errors.map((e) => [e.code, e.message])).toEqual([
      ["E0925", "Operator '+' is not valid on a string"],
    ]);
    // Reported at the string
    expect(source.slice(errors[0].span.column).startsWith(at)).toBe(true);
  });

  it("reads a member of the enum being declared as an i32 (ADR-017)", () => {
    const errors = analyze(
      "enum EPerm { READ <- 1, WRITE <- 2, RW <- EPerm.READ | EPerm.WRITE }",
    );
    expect(errors).toEqual([]);
  });

  it.each([
    ["by its name", "RW <- Perm.READ | Perm.WRITE"],
    ["through this", "RW <- this.Perm.READ | this.Perm.WRITE"],
  ])(
    "reads a member of a scope's enum being declared as an i32, %s",
    (_label, member) => {
      const errors = analyze(
        `scope Motor { public enum Perm { READ <- 1, WRITE <- 2, ${member} } }`,
      );
      expect(errors).toEqual([]);
    },
  );

  it("leaves a C header enum as it was (#2352)", () => {
    const symbolTable = new SymbolTable();
    const at = {
      sourceFile: "api.h",
      span: TestSourceSpan.at(1),
      sourceLanguage: ESourceLanguage.C,
      visibility: "public",
    } as const;
    symbolTable.addCSymbol({
      kind: "type",
      name: "perm_t",
      type: "enum {P_READ,P_WRITE}",
      ...at,
    });
    symbolTable.addCSymbol({
      kind: "variable",
      name: "p",
      type: "perm_t",
      ...at,
    });
    const { syntax, context } = testAnalysisContextFor(
      "void main() { u32 a <- 1; u32 r <- a + p; u32 m <- p | 1; }",
      { cppMode: false, symbolTable },
    );
    expect(
      new OperatorOperandAnalyzer(context).analyze(
        syntax,
        ValuePositions.of(syntax, context),
      ),
    ).toEqual([]);
  });

  it.each([
    [
      "a ternary's array arm",
      "u8 r <- ((n = 1) ? row : row) + 1;",
      "+",
      "an array",
    ],
    [
      "a string literal under -",
      'string<4> r <- "ab" - "cd";',
      "-",
      "a string",
    ],
    ["a concatenation under -", "string<8> r <- (s + s) - s;", "-", "a string"],
    ["an enum composite under +", "u8 r <- (m | m) + 1;", "|", "an enum"],
  ])("rejects %s once (#2347 review)", (_label, body, operator, noun) => {
    expect(run(body)).toEqual([
      ["E0925", `Operator '${operator}' is not valid on ${noun}`],
    ]);
  });

  it.each([
    ["-row + 1", "u8 r <- -row + 1;"],
    ["~k & 1", "u32 r <- ~k & 1;"],
    ["n + row + n", "u8 r <- n + row + n;"],
  ])("reports %s once: one mistake, one place", (_label, body) => {
    expect(run(body)).toHaveLength(1);
  });

  it.each([
    ["a ternary's number arms", "u8 r <- ((n = 1) ? n : 2) + 1;"],
    ["a number composite", "u8 r <- (n + 1) * 2;"],
    ["concatenated literals", 'string<8> r <- "ab" + "cd";'],
  ])("takes %s", (_label, body) => {
    expect(run(body)).toEqual([]);
  });

  it("reports a bool inside a composite once, as E0807", () => {
    const errors = analyze(
      inMain("u8 r <- (a + 1) * 2; mut u8 t <- 0; t +<- (a + 1);"),
    );
    expect(errors.map((e) => e.code)).toEqual(["E0807", "E0807"]);
  });

  // ADR-024: `m +<- f` is `m <- m + f`, whose left operand is first
  it("judges a compound as its operation, the target first", () => {
    const errors = analyze(
      "enum EMode { IDLE } void main() { bool f <- true; mut EMode m <- EMode.IDLE; m +<- f; }",
    );
    expect(errors.map((e) => e.code)).toEqual(["E0925"]);
  });

  // #2264's compound half: `e +<- 1` is `e <- e + 1`, which ADR-017 rejects
  it("rejects an enum compound target, naming the member write", () => {
    const errors = analyze(
      "enum EMode { IDLE } void main() { mut EMode e <- EMode.IDLE; e +<- 1; }",
    );
    expect(errors.map((e) => [e.code, e.message, e.helpText])).toEqual([
      [
        "E0925",
        "Operator '+<-' is not valid on an enum: 'e' holds a 'EMode'",
        "MISRA C:2012 Rule 10.1: an enum is not a number (ADR-017). Assign it a member of 'EMode' instead, e.g. e <- EMode.<member>.",
      ],
    ]);
  });

  it("takes a combination of the enum being declared's members (ADR-017)", () => {
    const errors = analyze(
      "enum EPerm { READ <- 1, WRITE <- 2, ALL <- (EPerm.READ | EPerm.WRITE) + 1 }",
    );
    expect(errors).toEqual([]);
  });

  it("does not carry the enum being declared past it, with it declared last", () => {
    const errors = analyze(
      "void main() { mut u8 n <- 0; n +<- Perm.READ; } enum Perm { READ <- 1 }",
    );
    expect(errors.map((e) => e.code)).toEqual(["E0925"]);
  });

  it("still rejects another enum's member in a member value", () => {
    const errors = analyze(
      "enum EMode { IDLE, RUN } enum EPerm { READ <- 1, RW <- EMode.RUN | 2 }",
    );
    expect(errors.map((e) => e.code)).toEqual(["E0925"]);
  });
});
