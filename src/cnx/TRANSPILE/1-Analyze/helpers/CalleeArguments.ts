/**
 * How many arguments the callee of a call takes, and whether the call can
 * pass that many (E0982): the one answer, whatever the call goes through.
 *
 * A call with a wrong count never compiles, and the rule must not reject one
 * that does, so it speaks only where both counts are certain. A cnx function
 * declares its parameters, a value of a callback type takes those of the
 * function that is its type (ADR-029), and a header's callee takes what
 * `CCalleeArguments` can say it does.
 */

import CallParameter from "../../../utils/CallParameter";
import CallReach from "../../../utils/CallReach";
import ExpressionNodes from "../../../utils/ExpressionNodes";
import SafeDivision from "../../../utils/SafeDivision";
import CCalleeArguments from "./CCalleeArguments";
import FunctionTypeFacts from "./FunctionTypeFacts";
import type IFunctionSymbol from "../../../types/symbols/IFunctionSymbol";
import type TExpression from "../../../types/syntax/TExpression";
import type TExpressionOf from "../../../types/syntax/TExpressionOf";
import type IArgumentRange from "../../../utils/types/IArgumentRange";
import type TMacroArgumentCount from "../../../types/TMacroArgumentCount";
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
    // ADR-051's builtins, whatever a header names so: E0884 counts for them
    if (SafeDivision.callOf(chain) !== null) return [];
    const { callAt, cCallee } = chainCall;
    const taken = CalleeArguments.taken(chain, chainCall, context);
    const passed = CalleeArguments.passed(chainCall, context);
    return taken.some((range) => CallReach.overlap(range, passed)) ||
      (cCallee !== null &&
        CCalleeArguments.isOpen(chain, callAt, cCallee, context))
      ? []
      : taken;
  }

  /** What each function the call may reach takes; none where nothing says */
  private static taken(
    chain: TExpressionOf<"postfix">,
    chainCall: IChainCall,
    context: IAnalysisContext,
  ): readonly IArgumentRange[] {
    if (chainCall.cCallee !== null) {
      return CCalleeArguments.taken(chainCall.cCallee, context);
    }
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
   * names a macro that may hold several. A macro may hold none as well, and a
   * header's `f()` compiles from `f(NOTHING)` and `f(SAME())`; cnx writes an
   * argument to its own function for a parameter, so there each written one
   * counts.
   */
  private static passed(
    chainCall: IChainCall,
    context: IAnalysisContext,
  ): IArgumentRange {
    const written = chainCall.call.arguments.length;
    const counts = chainCall.call.arguments.map((argument) => {
      const nodes = ExpressionNodes.direct(argument);
      const filled = nodes.flatMap(CalleeArguments.filledMacro);
      const named = nodes.map((node) => {
        const count = CalleeArguments.countOf(node, context);
        return count === "optional" && filled.includes(node) ? "one" : count;
      });
      return (["any", "optional"] as const).find((count) =>
        named.includes(count),
      );
    });
    const isAny = counts.includes("any");
    const least = isAny
      ? 0
      : written - counts.filter((count) => count === "optional").length;
    return {
      least: chainCall.cCallee === null ? written : least,
      most: isAny ? null : written,
    };
  }

  /** The `SAME` of `SAME(5)`, a use that passes its macro something */
  private static filledMacro(node: TExpression): readonly TExpression[] {
    if (node.kind !== "postfix") return [];
    const first = node.ops[0];
    return first?.kind === "call" && first.arguments.length > 0
      ? [node.primary]
      : [];
  }

  /**
   * What C may read `node` as by the macro it names, a member's name
   * included, since C replaces that too. Where some of the file's macros were
   * not read, a name nothing declares may be one, and so may any member.
   */
  private static countOf(
    node: TExpression,
    context: IAnalysisContext,
  ): TMacroArgumentCount {
    const { program, sourceFile } = context;
    const name = CalleeArguments.bareName(node);
    const members =
      node.kind === "postfix" ? CCalleeArguments.memberNames(node) : [];
    const names = name === null ? members : [name, ...members];
    const counts = names.map((each) =>
      program.macroArgumentCount(sourceFile, each),
    );
    const isUnread =
      program.headerMacrosUnread(sourceFile) &&
      (members.some((member) => member !== name) ||
        (name !== null &&
          program.bindValue(sourceFile, null, name, node.span) === null));
    if (isUnread || counts.includes("any")) return "any";
    return counts.includes("optional") ? "optional" : "one";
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
