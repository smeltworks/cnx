/**
 * Unit tests for ExpressionShape: shape questions over a lowered expression.
 */
import { describe, it, expect } from "vitest";
import ExpressionShape from "../ExpressionShape";
import CnxSourceParser from "../../PARSE/2-Parse/CnxSourceParser";
import SyntaxLowering from "../../PARSE/2-Parse/SyntaxLowering";
import * as Parser from "../../PARSE/2-Parse/grammar/CnxParser";

function parseExpression(exprSource: string): Parser.ExpressionContext {
  // Wrap in a variable declaration in main() to get a complete program
  const source = `void main() { u32 x <- ${exprSource}; }`;
  const { tree, parseErrors: errors } = CnxSourceParser.parse(source);

  if (errors.length > 0) {
    throw new Error(`Parse failed: ${errors.map((e) => e.message).join(", ")}`);
  }

  // Navigate to the expression in the AST
  // Find main function
  for (const decl of tree.declaration()) {
    if (decl.functionDeclaration()) {
      const funcDecl = decl.functionDeclaration()!;
      if (funcDecl.IDENTIFIER().getText() === "main") {
        const block = funcDecl.block();
        if (block && block.statement().length > 0) {
          const stmt = block.statement()[0];
          const varDecl = stmt.variableDeclaration();
          if (varDecl?.expression()) {
            return varDecl.expression()!;
          }
        }
      }
    }
  }

  throw new Error("Could not find expression in parsed tree");
}

const lowered = (source: string) =>
  SyntaxLowering.expression(parseExpression(source));

describe("ExpressionShape", () => {
  describe("simpleIdentifier", () => {
    it("should return identifier name for simple variable", () => {
      expect(ExpressionShape.simpleIdentifier(lowered("myVar"))).toBe("myVar");
    });

    it.each([
      ["should return null for member access", "obj.field"],
      ["should return null for array indexing", "arr[0]"],
      ["should return null for numeric literal", "42"],
      ["should return null for binary expression", "a + b"],
      // #1445: carried over from CodegenParserUtils' duplicate of this
      // function when that copy was deleted.
      ["should return null for function call", "foo()"],
      ["should return null for a parenthesized name", "(myVar)"],
      ["should return null for a negated name", "-myVar"],
      ["should return null for a this-rooted member", "this.myVar"],
    ])("%s", (_label, source) => {
      expect(ExpressionShape.simpleIdentifier(lowered(source))).toBeNull();
    });
  });

  // #1203 review: only the bracketed node itself is seen through; a chain
  // keeps its own nodes, so 2.2's plans keyed by them still find them
  // #1498: a value an operator computes is evaluated at its destination's
  // type (ADR-024, #1754); a bool an operator gives, and a negated literal,
  // are not
  describe("isEvaluated", () => {
    it.each([
      ["a + b", true],
      ["(a * b)", true],
      ["a << 1", true],
      ["a | b", true],
      ["-a", true],
      ["~a", true],
      ["a", false],
      ["(a)", false],
      ["-5", false],
      ["!a", false],
      ["a < b", false],
      ["a = b", false],
      ["a && b", false],
      ["a || b", false],
      ["f(a + b)", false],
    ])("%s is %s", (source, expected) => {
      expect(ExpressionShape.isEvaluated(lowered(source))).toBe(expected);
    });
  });

  describe("unparenthesized", () => {
    it.each([
      ["(myVar)", "identifier"],
      ["((cfg.total))", "postfix"],
      ["(arr[0])", "postfix"],
      ["(a + b)", "binary"],
      ["myVar", "identifier"],
      ["((1))", "literal"],
      ["(a) + b", "binary"],
    ])("%s holds a %s", (source, kind) => {
      expect(ExpressionShape.unparenthesized(lowered(source)).kind).toBe(kind);
    });

    it("leaves a bracketed chain to postfixView as its own primary", () => {
      const view = ExpressionShape.postfixView(lowered("(cfg.total)"));
      expect(view?.primary.kind).toBe("parenthesized");
      expect(view?.ops).toEqual([]);
    });
  });

  describe("rootName", () => {
    it.each([
      ["myVar", "myVar"],
      ["obj.field", "obj"],
      ["grid[1][2]", "grid"],
      ["getStr()[0]", "getStr"],
      ["this.myVar", null],
      ["(a).b", null],
      ["a + b", null],
    ])("%s -> %s", (source, expected) => {
      expect(ExpressionShape.rootName(lowered(source))).toBe(expected);
    });
  });
  describe("isStringLiteral", () => {
    it.each([
      ['"a"', true],
      ['"a" < "b"', false],
      ['("a")', false],
      ["s", false],
    ])("%s -> %s", (source, expected) => {
      expect(ExpressionShape.isStringLiteral(lowered(source))).toBe(expected);
    });
  });

  describe("writtenThrough", () => {
    it.each([
      ["p.header[4][3]", 0, "p"],
      ["p.header[4][3]", 1, "p.header"],
      ["packets[1].header[4]", 2, "packets[1].header"],
      ["this.flags[4]", 1, "this.flags"],
      ["a[i + 1].b", 2, "a[i + 1].b"],
    ])("%s through %i op(s) is %s", (source, count, written) => {
      const chain = lowered(source);
      if (chain.kind !== "postfix") throw new Error("not a postfix chain");

      expect(ExpressionShape.writtenThrough(chain, count)).toBe(written);
    });
  });

  describe("headOf", () => {
    it.each([
      ["myVar", null, "myVar", 0],
      ["x[1].y", null, "x", 0],
      ["this.x.y", "this", "x", 1],
      ["global.x", "global", "x", 1],
      ["(a).b", null, null, 0],
      ["a + b", null, null, 0],
    ])("%s", (source, root, name, opsConsumed) => {
      const head = ExpressionShape.headOf(lowered(source));

      expect(head.root).toBe(root);
      expect(head.identifier?.name ?? null).toBe(name);
      expect(head.opsConsumed).toBe(opsConsumed);
    });

    it.each(["this[0]", "global[0]"])(
      "names nothing when %s subscripts its root",
      (source) => {
        const head = ExpressionShape.headOf(lowered(source));

        expect(head.identifier).toBeNull();
        expect(head.opsConsumed).toBe(1);
      },
    );

    it("puts a rooted chain's call after the consumed name", () => {
      const head = ExpressionShape.headOf(lowered("this.read()"));

      expect(head.ops[head.opsConsumed]?.kind).toBe("call");
    });

    it("places a rooted name at its own token, not at the dot", () => {
      // `void main() { u32 x <- ` is 23 columns; `this.` takes 5 more
      const head = ExpressionShape.headOf(lowered("this.myVar"));

      expect(head.identifier?.span).toMatchObject({ line: 1, column: 28 });
    });
  });

  describe("placeHeadOf", () => {
    it.each([
      ["myVar", null, "myVar", 0, 0],
      ["(a).b", null, "a", 0, 1],
      ["((a)).b[0]", null, "a", 0, 2],
      ["(this.x).y", "this", "x", 1, 2],
      ["(a.b[1]).c", null, "a", 0, 3],
      ["(a + b).c", null, null, 0, 1],
    ])("%s", (source, root, name, opsConsumed, opCount) => {
      const head = ExpressionShape.placeHeadOf(lowered(source));

      expect(head.root).toBe(root);
      expect(head.identifier?.name ?? null).toBe(name);
      expect(head.opsConsumed).toBe(opsConsumed);
      expect(head.ops).toHaveLength(opCount);
    });

    it("keeps the parentheses headOf sees", () => {
      expect(ExpressionShape.headOf(lowered("(a).b")).identifier).toBeNull();
    });
  });

  describe("writtenCall", () => {
    /** The callee as the source spells it, and how many arguments the call takes */
    const called = (source: string): string | null => {
      const call = ExpressionShape.writtenCall(lowered(source));
      if (call === null) return null;
      const root = call.callee.root === null ? "" : `${call.callee.root}.`;
      const rest = call.callee.ops.map((op) =>
        op.kind === "member" ? `.${op.name}` : `<${op.kind}>`,
      );
      return `${root}${call.callee.name}${rest.join("")}/${call.args.length}`;
    };

    it.each([
      ["f()", "f/0"],
      ["f(1, 2)", "f/2"],
      ["this.f(1)", "this.f/1"],
      ["global.f()", "global.f/0"],
      ["S.f(1)", "S.f/1"],
      ["global.S.f()", "global.S.f/0"],
      ["(f)()", "f/0"],
      ["((f))()", "f/0"],
      ["(this.f)()", "this.f/0"],
      ["((S.f))(1, 2)", "S.f/2"],
      ["(global.S.f)()", "global.S.f/0"],
    ])(
      "reads what `%s` calls, as written before its arguments",
      (source, read) => {
        expect(called(source)).toBe(read);
      },
    );

    it("reads the first call of a chain, and what is written before it", () => {
      expect(called("make(1).run(2, 3)")).toBe("make/1");
      expect(called("table[0](1)")).toBe("table<subscript>/1");
    });

    it("has no call for a name, a member, a subscript or a literal", () => {
      expect(called("f")).toBeNull();
      expect(called("S.f")).toBeNull();
      expect(called("table[0]")).toBeNull();
      expect(called("5")).toBeNull();
    });

    it("holds where the call is written", () => {
      const call = ExpressionShape.writtenCall(lowered("this.f(1)"));

      expect(call?.callee.at).toEqual({ line: 1, column: 23 });
    });

    it("holds the outer call's span when the callee is parenthesized", () => {
      const call = ExpressionShape.writtenCall(lowered("((this.f))()"));

      expect(call?.callee.name).toBe("f");
      expect(call?.callee.at).toEqual({ line: 1, column: 23 });
    });
  });
});
