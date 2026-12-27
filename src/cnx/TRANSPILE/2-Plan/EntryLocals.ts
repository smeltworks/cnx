import BoundsNarrowing from "./BoundsNarrowing";
import DeclarationParts from "../../utils/DeclarationParts";
import ExpressionNodes from "../../utils/ExpressionNodes";
import TypeResolver from "../../utils/TypeResolver";
import emittedLocalName from "../../utils/emittedLocalName";
import type ILocalDeclaration from "../../types/ILocalDeclaration";
import type IPlannedOverflowHelper from "../../types/IPlannedOverflowHelper";
import type ITypingContext from "../../types/ITypingContext";
import type IParameterSyntax from "../../types/syntax/IParameterSyntax";
import type TMemberDeclaration from "../../types/syntax/TMemberDeclaration";
import type IPlannedEntryLocal from "./types/IPlannedEntryLocal";

type TFunctionMember = Extract<TMemberDeclaration, { kind: "function" }>;

/**
 * Each parameter 1.4 gave a local on entry (`entryLocalName`) that its
 * function's body names, whoever calls it, and what that local holds. One the
 * body never names is given none, so no local goes unused.
 */
class EntryLocals {
  /** `use` records each helper a narrowing calls */
  static of(
    functions: ReadonlyArray<TFunctionMember>,
    typing: ITypingContext,
    use: (helper: IPlannedOverflowHelper) => void,
  ): ReadonlyMap<IParameterSyntax, IPlannedEntryLocal> {
    const entries = new Map<IParameterSyntax, IPlannedEntryLocal>();
    for (const fn of functions) {
      const named = EntryLocals.declarationsNamed(fn, typing);
      for (const parameter of fn.parameters ?? []) {
        const binding = typing.program.declarationOf(
          typing.sourceFile,
          parameter.name,
          parameter.nameSpan,
        );
        if (binding?.kind !== "local") continue;
        const declaration = binding.declaration;
        const localName = declaration.entryLocalName;
        if (localName === null || !named.has(declaration)) continue;
        entries.set(
          parameter,
          EntryLocals.planned(declaration, localName, typing, use),
        );
      }
    }
    return entries;
  }

  private static planned(
    declaration: ILocalDeclaration,
    localName: string,
    typing: ITypingContext,
    use: (helper: IPlannedOverflowHelper) => void,
  ): IPlannedEntryLocal {
    const parameterCName = emittedLocalName(declaration);
    if (declaration.overflowBounds === null) {
      const cnxType = TypeResolver.getTypeName(declaration.type);
      return { parameterCName, localName, cnxType, narrowing: null };
    }
    const narrowing = BoundsNarrowing.ofParameter(declaration, typing);
    use(narrowing.helper);
    const cnxType = narrowing.helper.cnxType;
    return { parameterCName, localName, cnxType, narrowing };
  }

  /** Every local declaration a name in `fn`'s body binds to, read or written */
  private static declarationsNamed(
    fn: TFunctionMember,
    typing: ITypingContext,
  ): ReadonlySet<ILocalDeclaration> {
    const named = new Set<ILocalDeclaration>();
    for (const node of DeclarationParts.of(fn, new Set(), "written").flatMap(
      ExpressionNodes.of,
    )) {
      if (node.kind !== "identifier") continue;
      const binding = typing.program.bindValue(
        typing.sourceFile,
        null,
        node.name,
        node.span,
      );
      if (binding?.kind === "local") named.add(binding.declaration);
    }
    return named;
  }
}

export default EntryLocals;
