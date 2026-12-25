/**
 * E0982: a call passes a number of arguments its callee does not take.
 *
 * Too many stopped the transpiler where 2.2 looked for the parameter of each
 * argument, and too few wrote C that does not compile. `CalleeArguments` says
 * which calls these are; ADR-051's `safe_div` and `safe_mod` have their own
 * rule (E0884).
 */

import ArgumentCounts from "../../utils/ArgumentCounts";
import BindingSite from "../../utils/BindingSite";
import DeclarationParts from "../../utils/DeclarationParts";
import ExpressionNodes from "../../utils/ExpressionNodes";
import CalleeArguments from "./helpers/CalleeArguments";
import FunctionReference from "./helpers/FunctionReference";
import type IBaseAnalysisError from "./types/IBaseAnalysisError";
import type IAnalysisContext from "./types/IAnalysisContext";
import type IChainCall from "./types/IChainCall";
import type IProgramSyntax from "../../types/syntax/IProgramSyntax";
import type TExpression from "../../types/syntax/TExpression";
import type TExpressionOf from "../../types/syntax/TExpressionOf";

class ArgumentCountAnalyzer {
  constructor(private readonly context: IAnalysisContext) {}

  public analyze(program: IProgramSyntax): IBaseAnalysisError[] {
    return program.members.flatMap((member) =>
      DeclarationParts.of(member.declaration)
        .flatMap(ExpressionNodes.of)
        .flatMap((expr) => this.checkChain(expr)),
    );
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
        helpText: ArgumentCountAnalyzer.help(chainCall),
        declaredAt: chainCall.callee
          ? BindingSite.ofSymbol(chainCall.callee)
          : undefined,
      },
    ];
  }

  private static help(chainCall: IChainCall): string {
    const names = chainCall.callee?.parameters.map(({ name }) => `'${name}'`);
    return names === undefined || names.length === 0
      ? "It has no parameters, so call it with no arguments."
      : `Pass one argument for each of its parameters: ${names.join(", ")}.`;
  }
}

export default ArgumentCountAnalyzer;
