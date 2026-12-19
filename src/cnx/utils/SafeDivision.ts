/**
 * ADR-051's `safe_div` / `safe_mod` calls, and which argument they write to.
 *
 * #1322: two rules ask the same thing of these calls and they are not the same
 * rule. ADR-051 governs their SHAPE -- four arguments, the first a variable to
 * receive the quotient (E0884/E0885). ADR-071 governs mutability, and the
 * first argument is written through, so a read-only binding there is written
 * exactly as `K <- 1` writes it (E0900).
 *
 * The fact both need -- "argument 0 of this call is an output parameter" -- is
 * a property of these two builtins and belongs in one place. Before it was
 * shared, the const rule could not see the site at all: it walks assignment
 * targets, and this is a call argument. `safe_div(K, 10, 2, 0)` emitted `&K`
 * into a non-const pointer parameter, which gcc rejects with
 * `discards 'const' qualifier`, at exit 0.
 */

import type IOperandType from "../types/IOperandType";
import type ISafeDivisionArguments from "../types/ISafeDivisionArguments";
import type TExpression from "../types/syntax/TExpression";
import ExpressionShape from "./ExpressionShape";
import OperandTyper from "./OperandTyper";
import type ITypingContext from "../types/ITypingContext";
import type ISourceSpan from "../types/ISourceSpan";

type TSafeDivisionName = "safe_div" | "safe_mod";

const OPERATIONS: Readonly<Record<TSafeDivisionName, "div" | "mod">> = {
  safe_div: "div",
  safe_mod: "mod",
};

const isName = (name: string): name is TSafeDivisionName =>
  Object.hasOwn(OPERATIONS, name);

/** ADR-051's arguments, in order: output, numerator, divisor, default */
const OUTPUT = 0;
const NUMERATOR = 1;
const DIVISOR = 2;
const DEFAULT = 3;

class SafeDivision {
  /** How many arguments a call passes (E0884) */
  static readonly ARGUMENT_COUNT = DEFAULT + 1;

  /**
   * The call this postfix expression is, when it is one of ADR-051's, with the
   * arguments as written. Null for anything else.
   *
   * The name must be a bare primary identifier followed by exactly one call
   * op: `safe_div(...)`. A member access that happens to end in the same name
   * is a different function.
   */
  static callOf(
    expr: TExpression,
  ): { name: TSafeDivisionName; args: readonly TExpression[] } | null {
    if (expr.kind !== "postfix" || expr.ops.length !== 1) return null;
    if (expr.primary.kind !== "identifier") return null;
    const name = expr.primary.name;
    const op = expr.ops[0];
    if (!isName(name) || op.kind !== "call") return null;
    return { name, args: op.arguments };
  }

  /** The helper family a call is written through: `cnx_safe_div_*` or `cnx_safe_mod_*` */
  static operationOf(name: TSafeDivisionName): "div" | "mod" {
    return OPERATIONS[name];
  }

  /** The operator a call divides with: `safe_div` is `/`, `safe_mod` is `%` */
  static operatorOf(name: TSafeDivisionName): "/" | "%" {
    return OPERATIONS[name] === "div" ? "/" : "%";
  }

  /**
   * The output's operand type, the type a call divides in (#1754): the
   * helper is written in it (2.2), and the numerator and default land in it
   * as a call argument lands in its parameter (ADR-024, #2424). The divisor
   * does not land: it is a `/` divisor (ADR-044) and the helper takes it
   * wider (#2415).
   */
  static outputOf(
    args: readonly TExpression[],
    ctx: ITypingContext,
  ): IOperandType | null {
    // Only a variable is an output (E0885's own test): an expression has no
    // address to write to, so no type a value lands in
    const output = SafeDivision.outputVariableOf(args);
    if (output === null) return null;
    return SafeDivision.namesVariable(output.name, output.expression.span, ctx)
      ? OperandTyper.typeOf(output.expression, ctx)
      : null;
  }

  /**
   * Whether the output's name binds to a variable -- a local, a parameter
   * or a variable -- which has an address to write to. A function, a scope
   * or a header's name does not, and is E0885 (#1498: once a function value
   * had a type, the numerator and default landed in a callback type).
   */
  static namesVariable(
    name: string,
    at: ISourceSpan,
    ctx: ITypingContext,
  ): boolean {
    const kind = ctx.program.bindValue(ctx.sourceFile, null, name, at)?.kind;
    return kind === "local" || kind === "variable";
  }

  /** Whether argument `index` lands in the output's type: numerator, default */
  static landsInOutput(index: number): boolean {
    return index === NUMERATOR || index === DEFAULT;
  }

  /** The numerator, whose landing in the output's type a division is at */
  static numeratorOf(args: readonly TExpression[]): TExpression | undefined {
    return args[NUMERATOR];
  }

  /** The divisor, when the call has one */
  static divisorOf(args: readonly TExpression[]): TExpression | undefined {
    return args[DIVISOR];
  }

  /** The numerator and the divisor: what the call divides (ADR-044, #1790) */
  static operandsOf(args: readonly TExpression[]): readonly TExpression[] {
    return args.slice(NUMERATOR, DIVISOR + 1);
  }

  /**
   * Whether argument `index` is written to the output whole: the default,
   * when the divisor is zero (ADR-051). The numerator lands in the output's
   * type too, but what the call writes is its quotient.
   */
  static storedInOutput(index: number): boolean {
    return index === DEFAULT;
  }

  /**
   * The four arguments by position, for whatever a pass holds for one (#2739);
   * null when the call does not pass exactly four, which is E0884
   */
  static argumentsOf<T>(args: readonly T[]): ISafeDivisionArguments<T> | null {
    if (args.length !== SafeDivision.ARGUMENT_COUNT) return null;
    return {
      output: args[OUTPUT],
      numerator: args[NUMERATOR],
      divisor: args[DIVISOR],
      defaultValue: args[DEFAULT],
    };
  }

  /**
   * The output argument and the variable it names; null when it names none
   * (E0885), or when the call passes no argument (E0884)
   */
  static outputVariableOf(
    args: readonly TExpression[],
  ): { readonly expression: TExpression; readonly name: string } | null {
    const expression = args[OUTPUT];
    if (expression === undefined) return null;
    const name = ExpressionShape.simpleIdentifier(expression);
    return name === null ? null : { expression, name };
  }
}

export default SafeDivision;
