/**
 * E0982: a call passes a number of arguments its callee does not take.
 *
 * Too many stopped the transpiler where 2.2 looked for the parameter of each
 * argument, and too few wrote C that does not compile. `CalleeArguments` says
 * which calls these are; ADR-051's `safe_div` and `safe_mod` have their own
 * rule (E0884).
 *
 * A call that may not be made at all is reported as that instead: recursion
 * (E0423), a function above its definition (E0422), a scope's private one
 * (E0436). With another count it would still not be allowed.
 */

import ArgumentCounts from "../../utils/ArgumentCounts";
import BindingSite from "../../utils/BindingSite";
import DeclarationParts from "../../utils/DeclarationParts";
import ExpressionNodes from "../../utils/ExpressionNodes";
import SourceOrder from "../../utils/SourceOrder";
import FunctionCallAnalyzer from "./FunctionCallAnalyzer";
import ScopeAccessAnalyzer from "./ScopeAccessAnalyzer";
import CalleeArguments from "./helpers/CalleeArguments";
import FunctionReference from "./helpers/FunctionReference";
import type IBaseAnalysisError from "./types/IBaseAnalysisError";
import type IAnalysisContext from "./types/IAnalysisContext";
import type IChainCall from "./types/IChainCall";
import type ISourceSite from "../../types/ISourceSite";
import type IArgumentRange from "../../utils/types/IArgumentRange";
import type IProgramSyntax from "../../types/syntax/IProgramSyntax";
import type TExpression from "../../types/syntax/TExpression";
import type TExpressionOf from "../../types/syntax/TExpressionOf";

class ArgumentCountAnalyzer {
  constructor(private readonly context: IAnalysisContext) {}

  public analyze(program: IProgramSyntax): IBaseAnalysisError[] {
    const wrong = program.members.flatMap((member) =>
      DeclarationParts.of(member.declaration)
        .flatMap(ExpressionNodes.of)
        .flatMap((expr) => this.checkChain(expr)),
    );
    if (wrong.length === 0) return wrong;
    const refused = [
      ...new FunctionCallAnalyzer(this.context).analyze(program),
      ...new ScopeAccessAnalyzer(this.context).analyze(program),
    ];
    // Those rules and the count each report a call at its chain's own span
    const chains = new Set(refused.map((error) => error.span));
    return [
      ...wrong.filter((error) => !chains.has(error.span)),
      ...refused,
    ].sort(SourceOrder.bySpan);
  }

  private checkChain(expr: TExpression): IBaseAnalysisError[] {
    if (expr.kind !== "postfix") return [];
    return FunctionReference.callsIn(expr, this.context).flatMap((chainCall) =>
      this.checkCall(expr, chainCall),
    );
  }

  private checkCall(
    chain: TExpressionOf<"postfix">,
    chainCall: IChainCall,
  ): IBaseAnalysisError[] {
    const taken = CalleeArguments.refusing(chain, chainCall, this.context);
    if (taken.length === 0) return [];
    return [
      {
        code: "E0982",
        span: chain.span,
        message: `'${chainCall.calledAs}' takes ${ArgumentCounts.taken(taken)}, not ${chainCall.call.arguments.length}`,
        helpText: ArgumentCountAnalyzer.help(chainCall, taken),
        declaredAt: this.declaredAt(chainCall),
      },
    ];
  }

  /** Where the callee says what it takes; undefined for `ISR`, nothing's own */
  private declaredAt(chainCall: IChainCall): ISourceSite | undefined {
    const { callee, cCallee } = chainCall;
    return callee
      ? BindingSite.ofSymbol(callee)
      : BindingSite.ofCName(cCallee?.name ?? null, this.context);
  }

  private static help(
    chainCall: IChainCall,
    taken: readonly IArgumentRange[],
  ): string {
    if (taken.every((range) => range.most === 0)) {
      return "It has no parameters, so call it with no arguments.";
    }
    const names = chainCall.callee?.parameters.map(({ name }) => `'${name}'`);
    return names === undefined
      ? "Its header declares which arguments it takes."
      : `Pass one argument for each of its parameters: ${names.join(", ")}.`;
  }
}

export default ArgumentCountAnalyzer;
