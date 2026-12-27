/**
 * Where a binding is declared: the declaration a written binding needs `mut`
 * on (ADR-071), or the one a diagnostic is about (#1402). A local's
 * declaration is in the file being analyzed; a global or a scope member may be
 * in an included one.
 */

import type IOperandType from "../types/IOperandType";
import type ISourceSite from "../types/ISourceSite";
import type TValueBinding from "../types/TValueBinding";
import type ITypingContext from "../types/ITypingContext";
import type TExpression from "../types/syntax/TExpression";
import type TTypeSyntax from "../types/syntax/TTypeSyntax";
import type IFunctionSymbol from "../types/symbols/IFunctionSymbol";
import type TSymbol from "../types/symbols/TSymbol";
import type TAnySymbol from "../types/symbols/TAnySymbol";
import type IChainStep from "../types/IChainStep";
import OperandTyper from "./OperandTyper";

class BindingSite {
  static of(
    binding: TValueBinding | null,
    context: Pick<ITypingContext, "sourceFile">,
  ): ISourceSite | undefined {
    if (binding?.kind === "local") {
      const at = binding.declaration.extent;
      return {
        sourcePath: context.sourceFile,
        line: at.line,
        column: at.column,
      };
    }
    if (binding?.kind === "variable" || binding?.kind === "function") {
      return BindingSite.ofSymbol(binding.symbol);
    }
    return undefined;
  }

  /** A declaration in the file being analyzed, at its own position */
  static ofSpan(
    span: Pick<ISourceSite, "line" | "column">,
    context: Pick<ITypingContext, "sourceFile">,
  ): ISourceSite {
    return {
      sourcePath: context.sourceFile,
      line: span.line,
      column: span.column,
    };
  }

  /** Where a symbol is declared, in whichever file declares it */
  static ofSymbol(
    symbol: Pick<IFunctionSymbol, "sourceFile" | "span">,
  ): ISourceSite {
    return {
      sourcePath: symbol.sourceFile,
      line: symbol.span.line,
      column: symbol.span.column,
    };
  }

  /**
   * #1402: a declaration by its C name -- this file's own first, then one
   * this file sees (`IProgram.visibleSiteOf`); undefined for a name nothing it
   * sees declares. `kind` keeps only symbols of that kind.
   */
  static ofCName(
    cName: string | null,
    context: Pick<ITypingContext, "program" | "sourceFile">,
    kind?: TSymbol["kind"],
  ): ISourceSite | undefined {
    const symbol = BindingSite.declarationOfCName(cName, context, kind);
    return symbol && context.program.visibleSiteOf(context.sourceFile, symbol);
  }

  /** The declaration `ofCName` places, for a caller that needs what it is */
  static declarationOfCName(
    cName: string | null,
    context: Pick<ITypingContext, "program" | "sourceFile">,
    kind?: TSymbol["kind"],
  ): TAnySymbol | undefined {
    if (cName === null) return undefined;
    const found = context.program
      .symbolTable()
      .getOverloadsByCName(cName)
      .filter(
        (candidate) =>
          (kind === undefined || candidate.kind === kind) &&
          context.program.seesSymbol(context.sourceFile, candidate),
      );
    return (
      found.find((candidate) => candidate.sourceFile === context.sourceFile) ??
      found[0]
    );
  }

  /**
   * #1402: the C header typedef whose sizes a written type does not show
   * (`bytes_t`, settled as `uint8_t[3]`), which a count against those sizes
   * is about; undefined where the spelling shows every size it has.
   *
   * @param settled the type text the position settled to, sizes included
   */
  static ofTypedefShape(
    written: TTypeSyntax,
    settled: string | null,
    context: Pick<ITypingContext, "program" | "sourceFile">,
  ): ISourceSite | undefined {
    if (settled === written.text) return undefined;
    const element = written.kind === "array" ? written.element : written;
    return element.kind === "user"
      ? BindingSite.ofCName(element.name, context)
      : undefined;
  }

  /** #1402: where `scopePath.name` is declared, by the binder's identity */
  static ofMember(
    scopePath: string,
    name: string,
    context: Pick<ITypingContext, "program" | "sourceFile">,
  ): ISourceSite | undefined {
    const symbol = context.program.memberOf(
      context.sourceFile,
      scopePath,
      name,
    );
    return symbol && context.program.visibleSiteOf(context.sourceFile, symbol);
  }

  /**
   * #1402: the declaration a chain is rooted in, `a` of `a.b[0].c`; for a
   * scope root, the member it names, `label` of `Store.label`
   */
  static ofChain(
    chain: TExpression,
    context: ITypingContext,
  ): ISourceSite | undefined {
    const typing = OperandTyper.chainOf(chain, context);
    const root = typing.root;
    if (root?.kind !== "scope") return BindingSite.of(root, context);
    const member = typing.steps[0]?.member;
    return member
      ? BindingSite.ofMember(root.scopePath, member, context)
      : undefined;
  }

  /**
   * #1402: the declaration of what a chain's last member names -- the struct
   * declaring `data` in `shared.data`, wherever that struct is declared; the
   * chain's root when it names no member
   */
  static ofSubject(
    chain: TExpression,
    context: ITypingContext,
  ): ISourceSite | undefined {
    const owner = OperandTyper.chainOf(chain, context)
      .steps.filter((step) => step.member !== null && step.property === null)
      .at(-1)?.before?.typeName;
    return owner
      ? (BindingSite.ofCName(owner, context) ??
          BindingSite.ofChain(chain, context))
      : BindingSite.ofChain(chain, context);
  }

  /**
   * #2079: the declaration a PROPERTY chain is about. Its subject's, as
   * `ofSubject` answers -- or, when the typer resolved a step whose prefix
   * NAMES a TYPE (`Point.type_byte_length`), that type's own declaration,
   * one or two includes away. One rule for both of the analyzer's paths
   * (#2079 review: it was decided inline for writes and not at all for reads)
   */
  static ofLengthSubject(
    chain: TExpression,
    step: IChainStep,
    context: ITypingContext,
  ): ISourceSite | undefined {
    return (
      BindingSite.ofSubject(chain, context) ??
      (step.beforeNamesType
        ? BindingSite.ofCName(step.before?.typeName ?? "", context)
        : undefined)
    );
  }

  /**
   * #1402: the declaration an operand diagnostic is about -- the first name
   * its operands read that is declared in another file, else the first
   * declared in this one; undefined when they read no declared name
   */
  static ofOperands(
    operands: readonly TExpression[],
    context: ITypingContext,
  ): ISourceSite | undefined {
    const sites = operands
      .flatMap((operand) => OperandTyper.valueLeaves(operand, context))
      .flatMap((leaf) => BindingSite.ofLeaf(leaf, context) ?? []);
    return (
      sites.find((site) => site.sourcePath !== context.sourceFile) ?? sites[0]
    );
  }

  /** A value leaf's declaration: its binding's, or an enum member's enum's */
  private static ofLeaf(
    leaf: IOperandType | null,
    context: ITypingContext,
  ): ISourceSite | undefined {
    if (leaf === null) return undefined;
    if (leaf.binding !== null) return BindingSite.of(leaf.binding, context);
    return context.program.symbolByCName(leaf.typeName ?? "")?.kind === "enum"
      ? BindingSite.ofCName(leaf.typeName, context)
      : undefined;
  }
}

export default BindingSite;
