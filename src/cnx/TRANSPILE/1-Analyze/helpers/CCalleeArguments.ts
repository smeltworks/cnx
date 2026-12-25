/**
 * How many arguments a header's callee takes, for a call that reaches one
 * (E0982): a C function, or a value of a C function-pointer type.
 *
 * A header can leave the count open, and a call C compiles must not be
 * rejected. `taken` counts what the header spells, where it spells a
 * prototype, and `isOpen` says whether C may read another count there.
 */

import CallReach from "../../../utils/CallReach";
import OperandTyper from "../../../utils/OperandTyper";
import TypedefChain from "../../../utils/TypedefChain";
import type ICFunctionSymbol from "../../../types/symbols/c/ICFunctionSymbol";
import type TExpression from "../../../types/syntax/TExpression";
import type TExpressionOf from "../../../types/syntax/TExpressionOf";
import type IArgumentRange from "../../../utils/types/IArgumentRange";
import type IAnalysisContext from "../types/IAnalysisContext";
import type ICCallee from "../types/ICCallee";
import type ICCalleeSignature from "../types/ICCalleeSignature";

/** What each of a callee's declarations takes, as its header spells it */
type TDeclaration =
  | ICFunctionSymbol
  | Pick<ICCalleeSignature, "parameters" | "parameterList" | "isVariadic">;

class CCalleeArguments {
  /** What each function the callee may be takes; none where none says */
  static taken(
    callee: ICCallee,
    context: IAnalysisContext,
  ): readonly IArgumentRange[] {
    return CCalleeArguments.declarationsOf(callee, context).map((declared) =>
      CallReach.range(
        CCalleeArguments.parametersOf(declared, context),
        declared.isVariadic === true,
      ),
    );
  }

  /**
   * Whether C may read another count than `taken` does, for the call at
   * `callAt`: a macro may stand for a name the call writes, or for a
   * parameter in the header's own list, both of which C replaces first; or
   * two files' compiles read the callee's header differently (#2514). It
   * reads every line of the run's headers, so it is asked of a call whose
   * count is wrong, not of each.
   */
  static isOpen(
    chain: TExpressionOf<"postfix">,
    callAt: number,
    callee: ICCallee,
    context: IAnalysisContext,
  ): boolean {
    const path = { ...chain, ops: chain.ops.slice(0, callAt) };
    return (
      CCalleeArguments.mayNameMacro(path, context) ||
      CCalleeArguments.isDisputed(path, callee, context) ||
      CCalleeArguments.declarationsOf(callee, context).some(
        ({ parameterList }) =>
          parameterList !== null &&
          context.program.macroSplitsList(parameterList),
      )
    );
  }

  private static declarationsOf(
    callee: ICCallee,
    context: IAnalysisContext,
  ): readonly TDeclaration[] {
    return callee.isValue
      ? callee.signatures
      : CCalleeArguments.prototypes(callee.name, context);
  }

  /**
   * The prototypes this file's headers declare the C function `name` with. C
   * checks a call against its prototypes alone, so a declaration without one,
   * C's `f()` or an old-style definition, says nothing. None where the
   * header's parser could not read one whole, nor in a C++ run, where another
   * declaration of the name may overload it.
   */
  private static prototypes(
    name: string,
    context: IAnalysisContext,
  ): readonly ICFunctionSymbol[] {
    if (context.program.cppMode()) return [];
    const prototypes = context.symbolTable
      .getCOverloads(name)
      .filter((symbol) => symbol.kind === "function")
      .filter(
        (declared) =>
          declared.isUnprototyped !== true &&
          context.program.seesForeignSymbol(context.sourceFile, declared),
      );
    return prototypes.some((symbol) => symbol.parameterList === null)
      ? []
      : prototypes;
  }

  /**
   * A declaration's parameters: none where its list is `void` alone (C11
   * 6.7.6.3p10), or a typedef of it, `f(VOID)` in a vendor's header
   */
  private static parametersOf(
    declared: TDeclaration,
    context: IAnalysisContext,
  ): ICCalleeSignature["parameters"] {
    return declared.parameterList !== null &&
      TypedefChain.namesVoid(declared.parameterList, context.symbolTable)
      ? []
      : (declared.parameters ?? []);
  }

  /**
   * Whether a macro may stand for a name written before the call: C replaces
   * it wherever it stands, a member's name included. A file whose macros were
   * not all read may name one anywhere.
   */
  private static mayNameMacro(
    path: TExpressionOf<"postfix">,
    context: IAnalysisContext,
  ): boolean {
    const { program, sourceFile } = context;
    const names = [
      ...(path.primary.kind === "identifier" ? [path.primary.name] : []),
      ...path.ops.flatMap((op) => (op.kind === "member" ? [op.name] : [])),
    ];
    return (
      program.headerMacrosUnread(sourceFile) ||
      names.some((name) => program.seesHeaderMacro(sourceFile, name))
    );
  }

  /**
   * Whether what the callee is read from stands in a header two files'
   * compiles read differently: its own declaration, or a type on the way to
   * it, `ops` in `ops.fill(a)`
   */
  private static isDisputed(
    path: TExpressionOf<"postfix">,
    callee: ICCallee,
    context: IAnalysisContext,
  ): boolean {
    const receivers = path.ops.map((_, end) =>
      OperandTyper.directTypeName(
        OperandTyper.typeOf(CCalleeArguments.upTo(path, end), context),
      ),
    );
    const typedefs = TypedefChain.of(callee.name, context.symbolTable);
    return [
      callee.name,
      ...receivers.filter((name) => name !== null),
      ...typedefs.map((typedef) => TypedefChain.unqualified(typedef.type)),
    ].some((name) => context.symbolTable.inDisputedHeader(name));
  }

  /** A chain through the first `end` of its operations */
  private static upTo(
    chain: TExpressionOf<"postfix">,
    end: number,
  ): TExpression {
    return end === 0
      ? chain.primary
      : { ...chain, ops: chain.ops.slice(0, end) };
  }
}

export default CCalleeArguments;
