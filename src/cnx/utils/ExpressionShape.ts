import type TExpression from "../types/syntax/TExpression";
import type TPostfixOpSyntax from "../types/syntax/TPostfixOpSyntax";
import type IChainHead from "../types/IChainHead";
import type IWrittenName from "../types/IWrittenName";
import type TExpressionOf from "../types/syntax/TExpressionOf";
import type TBinaryLevel from "../types/syntax/TBinaryLevel";

/** The levels whose result is a bool, not a number the operands compute */
const BOOLEAN_LEVELS: ReadonlySet<TBinaryLevel> = new Set<TBinaryLevel>([
  "or",
  "and",
  "equality",
  "relational",
]);

/**
 * Shape questions over a lowered expression, asked by 2.1 Analyze (which lowers
 * at the call) and by render alike, so the two cannot disagree (#1932).
 */
class ExpressionShape {
  /**
   * The expression as a primary and its postfix operations, when it is one --
   * no unary, binary or ternary operator at its top.
   */
  static postfixView(expr: TExpression): {
    readonly primary: TExpression;
    readonly ops: readonly TPostfixOpSyntax[];
  } | null {
    switch (expr.kind) {
      case "ternary":
      case "binary":
      case "unary":
      case "missing":
        return null;
      case "postfix":
        return { primary: expr.primary, ops: expr.ops };
      default:
        return { primary: expr, ops: [] };
    }
  }

  /**
   * The chain `expr` is, parentheses seen through: `(cfg).value` and
   * `(cfg.value)` are the chain `cfg.value`, since parentheses change no
   * place. A parenthesized operator's result stays the primary.
   */
  private static chainView(expr: TExpression): {
    readonly primary: TExpression;
    readonly ops: readonly TPostfixOpSyntax[];
  } {
    const view = ExpressionShape.postfixView(expr) ?? {
      primary: expr,
      ops: [],
    };
    if (view.primary.kind !== "parenthesized") return view;
    const inner = ExpressionShape.unparenthesized(view.primary);
    if (ExpressionShape.postfixView(inner) === null) return view;
    const chain = ExpressionShape.chainView(inner);
    return { primary: chain.primary, ops: [...chain.ops, ...view.ops] };
  }

  /**
   * #1209: an operator's result -- a ternary's, say -- which C binds a
   * subscript into unless it is parenthesized first
   */
  static isOperatorResult(expr: TExpression): boolean {
    return ExpressionShape.postfixView(expr) === null;
  }

  /**
   * #1498: whether an operator computes `expr`'s value from operands of its
   * own -- arithmetic, bitwise or a shift, or a unary `-` or `~` over a
   * value -- so ADR-024 evaluates it at its destination's type, operand by
   * operand (E0810, #1754). A comparison or a logical operator gives a bool
   * of its own, and a negated literal, `-5`, is one literal, so neither is.
   */
  static isEvaluated(expr: TExpression): boolean {
    const value = ExpressionShape.unparenthesized(expr);
    if (value.kind === "binary") return !BOOLEAN_LEVELS.has(value.level);
    if (value.kind !== "unary") return false;
    if (value.operator !== "-" && value.operator !== "~") return false;
    return value.operand.kind !== "literal";
  }

  /** The identifier a postfix chain starts from, or null */
  static rootName(expr: TExpression): string | null {
    const view = ExpressionShape.postfixView(expr);
    return view?.primary.kind === "identifier" ? view.primary.name : null;
  }

  /**
   * What a bracketed expression holds, through any number of brackets:
   * `((cfg.total))` is `cfg.total`. The held node itself, so a plan keyed by
   * that node still finds it (#1203 review).
   */
  /**
   * ADR-045: a `+` chain's operands, two or more, a parenthesized chain
   * inside one flattened (#1954, #2232); null for any other value. The one
   * rule for "is this a concatenation" that 2.1 and 2.2 read (#2160 review).
   */
  static concatenationOperands(
    expr: TExpression,
  ): readonly TExpression[] | null {
    const value = ExpressionShape.unparenthesized(expr);
    if (
      value.kind !== "binary" ||
      value.level !== "additive" ||
      !value.operators.every((operator) => operator === "+")
    ) {
      return null;
    }
    return value.operands.flatMap((operand) => {
      const inner = ExpressionShape.concatenationOperands(operand);
      return inner ?? [ExpressionShape.unparenthesized(operand)];
    });
  }

  static unparenthesized(expr: TExpression): TExpression {
    return expr.kind === "parenthesized"
      ? ExpressionShape.unparenthesized(expr.expression)
      : expr;
  }

  /**
   * The name an expression IS -- a bare identifier, no member, subscript or
   * call -- or null. The call-argument plan and SafeDivision/ConstAssignment
   * ask this one function (#1445, #1932).
   */
  static simpleIdentifier(expr: TExpression): string | null {
    const view = ExpressionShape.postfixView(expr);
    return view?.ops.length === 0 ? ExpressionShape.rootName(expr) : null;
  }

  /**
   * A string literal itself -- not an expression whose text merely starts and
   * ends with a quote, like `"a" < "b"` (#1956).
   */
  static isStringLiteral(expr: TExpression): boolean {
    return expr.kind === "literal" && expr.literalKind === "string";
  }

  /**
   * ADR-035: what a whole array is given -- a list, or for a `u8` array (or
   * a header's `char` array, #2484 review) a string literal. ADR-014 holds it wherever a whole array is taken: a
   * declaration (1.2's `ArrayForm`), and a field or an assignment target
   * (2.1's `WholeArrayValueAnalyzer`), so both ask this.
   */
  static givesWholeArray(
    value: TExpression,
    elementType: string | null,
  ): boolean {
    if (value.kind === "arrayInitializer") return true;
    return (
      ExpressionShape.isStringLiteral(value) &&
      (elementType === "u8" || elementType === "char")
    );
  }

  /**
   * #1209 (ADR-035): a value that is another array -- not a list, a struct
   * literal or a string literal -- which a whole array is copied from
   */
  static isArrayValue(value: TExpression): boolean {
    return (
      value.kind !== "arrayInitializer" &&
      value.kind !== "structInitializer" &&
      !ExpressionShape.isStringLiteral(value)
    );
  }

  /**
   * A postfix chain as written through its first `count` operations: the
   * value an operation applies to, as a message quotes it (`packets[1].header`
   * for the `[4]` of `packets[1].header[4]`). The source's spelling, not the
   * resolved symbol's, so a suggested fix is the text the developer wrote.
   */
  static writtenThrough(
    chain: TExpressionOf<"postfix">,
    count: number,
  ): string {
    return (
      chain.primary.written +
      chain.ops
        .slice(0, count)
        .map((op) => op.written)
        .join("")
    );
  }

  /**
   * A chain's head. A `this.`/`global.` root consumes the chain's first op, and
   * only a member op names it (`this[0]` names nothing). The typer, render's
   * subscript base and `UndeclaredValueAnalyzer` all ask this one function, for
   * expressions and assignment targets alike (#1932).
   */
  static headOf(chain: TExpression): IChainHead {
    return ExpressionShape.headOfView(
      ExpressionShape.postfixView(chain) ?? { primary: chain, ops: [] },
    );
  }

  /**
   * The name an expression starts from and what is written after it, or null
   * when its head names nothing. 1.3 records it where a function may be named,
   * and 2.1 reads it of the expression it analyzes, so both hand the binder the
   * same question (#1601).
   */
  static writtenName(expression: TExpression): IWrittenName | null {
    return ExpressionShape.writtenNameOf(
      ExpressionShape.headOf(expression),
      expression,
    );
  }

  /**
   * A postfix call's chain with parentheses around its callee seen through:
   * `(f)(1)` is the chain `f(1)`, and `((this.f))()` is `this.f()`. The
   * returned nodes keep the outer call's span, which is where 1.4 looks the
   * call up. Null for anything that is not a postfix call.
   */
  static callView(expression: TExpression): {
    readonly primary: TExpression;
    readonly ops: readonly TPostfixOpSyntax[];
  } | null {
    if (expression.kind !== "postfix") return null;
    return ExpressionShape.chainView(expression);
  }

  /**
   * What a call expression calls, as written before its arguments, and those
   * arguments. Null when the expression has no call.
   */
  static writtenCall(
    expression: TExpression,
  ): { callee: IWrittenName; args: readonly TExpression[] } | null {
    const view = ExpressionShape.callView(expression);
    if (view === null) return null;
    const written = ExpressionShape.writtenNameOf(
      ExpressionShape.headOfView(view),
      expression,
    );
    if (written === null) return null;
    const callAt = written.ops.findIndex((op) => op.kind === "call");
    const call = written.ops[callAt];
    if (call?.kind !== "call") return null;
    return {
      callee: { ...written, ops: written.ops.slice(0, callAt) },
      args: call.arguments,
    };
  }

  /**
   * `headOf` for the place a chain names, parentheses seen through:
   * `(cfg).value` writes and reads `cfg.value`. Render asks `headOf`, which
   * keeps the chain as written.
   */
  static placeHeadOf(chain: TExpression): IChainHead {
    return ExpressionShape.headOfView(ExpressionShape.chainView(chain));
  }

  private static writtenNameOf(
    head: IChainHead,
    expression: TExpression,
  ): IWrittenName | null {
    if (head.identifier === null) return null;
    return {
      root: head.root,
      name: head.identifier.name,
      ops: head.ops.slice(head.opsConsumed),
      at: { line: expression.span.line, column: expression.span.column },
    };
  }

  private static headOfView(view: {
    readonly primary: TExpression;
    readonly ops: readonly TPostfixOpSyntax[];
  }): IChainHead {
    const primary = view.primary;
    const ops = view.ops;
    if (primary.kind === "root") {
      const first = ops[0];
      const identifier =
        first?.kind === "member"
          ? { name: first.name, span: first.nameSpan }
          : null;
      return {
        primary,
        root: primary.root,
        identifier,
        ops,
        opsConsumed: 1,
        rootOp: ops[1] ?? null,
      };
    }
    const identifier =
      primary.kind === "identifier"
        ? { name: primary.name, span: primary.span }
        : null;
    return {
      primary,
      root: null,
      identifier,
      ops,
      opsConsumed: 0,
      rootOp: ops[0] ?? null,
    };
  }
}

export default ExpressionShape;
