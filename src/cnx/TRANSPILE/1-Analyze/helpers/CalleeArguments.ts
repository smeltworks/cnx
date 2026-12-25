/**
 * How many arguments the callee of a call takes, and whether the call can
 * pass that many (E0982): the one answer, whatever the call goes through.
 *
 * A call with a wrong count never compiles, and the rule must not reject one
 * that does, so it speaks only where both counts are certain. A cnx function
 * declares its parameters, and a value of a callback type takes those of the
 * function that is its type (ADR-029).
 */

import CallParameter from "../../../utils/CallParameter";
import CallReach from "../../../utils/CallReach";
import ExpressionNodes from "../../../utils/ExpressionNodes";
import FunctionTypeFacts from "./FunctionTypeFacts";
import type IFunctionSymbol from "../../../types/symbols/IFunctionSymbol";
import type TExpression from "../../../types/syntax/TExpression";
import type TExpressionOf from "../../../types/syntax/TExpressionOf";
import type IArgumentRange from "../../../utils/types/IArgumentRange";
import type IAnalysisContext from "../types/IAnalysisContext";
import type IChainCall from "../types/IChainCall";

class CalleeArguments {
  /**
   * What each function a call may reach takes, where the call certainly
   * passes a count none of them does; none for every other call
   */
  static refusing(
    chain: TExpressionOf<"postfix">,
    chainCall: IChainCall,
    context: IAnalysisContext,
  ): readonly IArgumentRange[] {
    const taken = CalleeArguments.taken(chain, chainCall, context);
    const passed = CalleeArguments.passed(chainCall.call.arguments, context);
    return taken.some((range) => CallReach.overlap(range, passed)) ? [] : taken;
  }

  /** What each function the call may reach takes; none where that is not certain */
  private static taken(
    chain: TExpressionOf<"postfix">,
    chainCall: IChainCall,
    context: IAnalysisContext,
  ): readonly IArgumentRange[] {
    const callee =
      chainCall.callee ?? CalleeArguments.isrCalled(chain, chainCall, context);
    return callee === null ? [] : [CallReach.range(callee.parameters, false)];
  }

  /** ADR-040's `ISR`, which no program declares, when a value of it is called */
  private static isrCalled(
    chain: TExpressionOf<"postfix">,
    chainCall: IChainCall,
    context: IAnalysisContext,
  ): IFunctionSymbol | null {
    const step = CallParameter.stepAt(chain, chainCall.callAt, context);
    return step?.before
      ? FunctionTypeFacts.callbackTypeOf(step.before, context)
      : null;
  }

  /**
   * How many arguments C reads: those written, or more where one of them
   * names a macro that may hold several
   */
  private static passed(
    written: readonly TExpression[],
    context: IAnalysisContext,
  ): IArgumentRange {
    const mayHoldMore = written.some((arg) =>
      ExpressionNodes.direct(arg).some((node) =>
        CalleeArguments.namesSeveral(node, context),
      ),
    );
    return { least: written.length, most: mayHoldMore ? null : written.length };
  }

  /**
   * Whether `node` names a macro C may read as several arguments, or a name
   * nothing declares where some of the file's macros were not read, which may
   * be one
   */
  private static namesSeveral(
    node: TExpression,
    context: IAnalysisContext,
  ): boolean {
    const { program, sourceFile } = context;
    const name = CalleeArguments.bareName(node);
    if (name === null) return false;
    return (
      program.macroSplitsArgument(sourceFile, name) ||
      (program.headerMacrosUnread(sourceFile) &&
        program.bindValue(sourceFile, null, name, node.span) === null)
    );
  }

  /** `x`, or the `x` of `global.x` */
  private static bareName(node: TExpression): string | null {
    if (node.kind === "identifier") return node.name;
    if (node.kind !== "postfix" || node.primary.kind !== "root") return null;
    const first = node.ops[0];
    return node.primary.root === "global" && first?.kind === "member"
      ? first.name
      : null;
  }
}

export default CalleeArguments;
