import type IPlannedArgument from "../../../2-Plan/types/IPlannedArgument";
/**
 * One argument of a function call, reduced to what the call generator asks of
 * it (#1445 box 3).
 *
 * The generator asks an argument node three things and nothing else: the name
 * it is bound to, render it, and render it through ADR-006 reference
 * semantics. 2.2 decided everything else, `&` included (#1991). Each is
 * deferred, for the reason below.
 *
 * ## Exactly one render happens per argument, and which one is the decision
 *
 * An argument takes one of three mutually exclusive routes: the Issue #937
 * callback-promoted branch writes the bound name and renders NOTHING; a C
 * function's argument renders with the target parameter's type expected; a
 * cnx parameter renders either by value or by reference. Rendering the
 * losing route would register that route's includes and `needs*` flags on
 * `TranspileState` -- and on the by-reference route, `ArgumentGenerator`'s C++
 * member conversion draws `TranspileState.getNextTempVarName()` and pushes onto
 * `pendingTempDeclarations`, so a discarded render emits a stray `_tmp<N>`
 * into the enclosing function and shifts the numbering of every later temp.
 */
interface IPlannedCallArgument {
  /**
   * The C name of the parameter the argument is, for one 2.2 planned as
   * `promoted-handle`: the name its signature declares, which is not the one
   * its author wrote where that would hide a file-scope name (ADR-057)
   */
  readonly renderBoundName: () => string;

  /**
   * The argument, rendered.
   *
   * Zero-argument on purpose: Issue #872's expected type, and the ADR-gated
   * bare-enum suppression with it, are planned by 2.2 for the argument's own
   * expression (#1991), so the generator passes nothing in.
   */
  readonly render: () => string;

  /** The argument, rendered by reference in the form 2.2 planned (ADR-006) */
  readonly renderByReference: () => string;

  /** 2.2's decision for how this argument is passed and written (#1991) */
  readonly planned: IPlannedArgument;
}

export default IPlannedCallArgument;
