import type IEvaluation from "./IEvaluation";
import type TConstResult from "./TConstResult";
import type IBoundedStore from "./IBoundedStore";
import type IAssignmentSyntax from "./syntax/IAssignmentSyntax";
import type TExpression from "./syntax/TExpression";

/**
 * 2.1's evaluations for one file: the type every operation runs at, decided
 * once for every later reader (#1754)
 */
interface IEvaluations {
  /**
   * Each operator node's: a binary at any level, a unary, a ternary. Read
   * one node at a time, which is what lets the walk's evaluations decide an
   * operation on its first read (#1754 review)
   */
  readonly of: Pick<ReadonlyMap<TExpression, IEvaluation>, "get">;
  /** Each compound assignment's operation, `y op<- b`, which has no node */
  readonly compounds: ReadonlyMap<IAssignmentSyntax, IEvaluation>;
  /** Each `safe_div` or `safe_mod` call's division, keyed by its call chain */
  readonly divisions: ReadonlyMap<TExpression, IEvaluation>;
  /**
   * The value of each operand an operation checks for a known value --
   * a binary's operands after its first, a unary's operand, a compound
   * assignment's value -- folded where no context types its literals, as
   * ADR-051's divisor rule and ADR-044's negation rule read it
   */
  readonly operands: ReadonlyMap<TExpression, TConstResult>;
  /**
   * ADR-044 (#2602): each value a store writes into a bounded place, folded
   * at the place's type. A value fixed at compile time is judged against
   * the bounds (E0868); any other is narrowed into them where it is stored.
   */
  readonly stores: ReadonlyMap<TExpression, IBoundedStore>;
  /**
   * ADR-044 (#2602): each argument a call passes to a bounded parameter of a
   * cnx function, folded at the parameter's type. A value fixed at compile
   * time is judged against the bounds at the call (E0868); any other is
   * narrowed on entry, in the callee, so nothing narrows it at the call.
   */
  readonly arguments: ReadonlyMap<TExpression, IBoundedStore>;
  /**
   * ADR-044 (#2602): each `safe_div` or `safe_mod` into a bounded output
   * whose quotient is known at compile time, by its call: the value it
   * stores when the divisor is not zero (ADR-051), judged against the
   * output's bounds (E0868). One the operands' shared bounds would reduce is
   * not here, since E0910 rejects it.
   */
  readonly quotients: ReadonlyMap<TExpression, IBoundedStore>;
  /**
   * ADR-024 "Positions without a destination": the integer type each argument
   * no parameter types is evaluated at, by the argument: the widest of its
   * typed operands, or `i32` where it has none (ADR-044). An argument that is
   * no integer has no entry. One of a C++ overload set has an entry where its
   * operands name a type; a number that names none there is written for the
   * overload that takes it. One of a function-like macro is judged the same
   * way, but C puts its plain number where the macro stands, so with no typed
   * operand it has the sign of that place (MISRA C:2012 Rule 10.4). Null for
   * one that takes no type from outside, and is written as it stands: a
   * number whose macro stands beside a type that is no integer's, and what
   * the macro takes as text (`TMacroArgumentUse`).
   */
  readonly untypedArguments: ReadonlyMap<TExpression, string | null>;
  /**
   * ADR-024 "Positions without a destination": the integer type C or C++ is
   * handed each argument at, by the argument, where the parameter's type
   * comes from the argument itself: a variadic one, one of C's `f()`, and one
   * of a C++ overload set. It is the widest type the argument's operands
   * name. An argument whose operands name no integer type has no entry: its
   * numbers are C's own `int`s. One of a function-like macro has none
   * either, since the macro's text takes it, not a parameter.
   */
  readonly passedTypes: ReadonlyMap<TExpression, string>;
}

export default IEvaluations;
