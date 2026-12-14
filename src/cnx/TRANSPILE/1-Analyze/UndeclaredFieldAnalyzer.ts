/**
 * #2061: a name a cnx struct does not declare, written as one of its fields.
 *
 * A struct initializer names fields (`{ x: 1, z: 2 }`) and a chain reads or
 * writes one (`a.z`). Each was emitted as written at exit 0, and the compiler
 * rejected the C: `'P' has no member named 'z'`. A bitmap has this rule
 * already (E0882); a struct had none.
 *
 * One question at both positions: does the struct declare the name. The
 * struct is the one the position settles -- the type the initializer's
 * position gives it, or the type the typer gave a chain's prefix -- and its
 * fields are the ones 1.3 declared, wherever the struct is declared.
 *
 * Not this rule's: a C or C++ header's struct, whose members the header
 * collectors can drop (#1712), so a name it does declare would be rejected;
 * a length property (E0867); a member of a value with no members (E0927);
 * a bitmap's member (E0882).
 *
 * Error code:
 * - E0963: a field the struct does not declare
 */
import BindingSite from "../../utils/BindingSite";
import ExpressionNodes from "../../utils/ExpressionNodes";
import OperandTyper from "../../utils/OperandTyper";
import ProgramAccesses from "../../utils/ProgramAccesses";
import SourceOrder from "../../utils/SourceOrder";
import type IChainStep from "../../types/IChainStep";
import type IValuePosition from "../../types/IValuePosition";
import type IStructSymbol from "../../types/symbols/IStructSymbol";
import type ISyntaxNode from "../../types/syntax/ISyntaxNode";
import type IProgramSyntax from "../../types/syntax/IProgramSyntax";
import type TExpression from "../../types/syntax/TExpression";
import type TExpressionOf from "../../types/syntax/TExpressionOf";
import StructInitializerType from "./helpers/StructInitializerType";
import ValuePositions from "./helpers/ValuePositions";
import type IAnalysisContext from "./types/IAnalysisContext";
import type IUndeclaredFieldError from "./types/IUndeclaredFieldError";

class UndeclaredFieldAnalyzer {
  private readonly found: IUndeclaredFieldError[] = [];

  public constructor(
    private readonly context: IAnalysisContext,
    private readonly positions: ReadonlyMap<TExpression, IValuePosition>,
  ) {}

  public analyze(program: IProgramSyntax): IUndeclaredFieldError[] {
    for (const expr of ProgramAccesses.expressions(program)) {
      if (expr.kind === "structInitializer") this.checkInitializer(expr);
    }
    // Every chain, read or written
    for (const expr of ExpressionNodes.ofProgram(program)) {
      if (expr.kind === "postfix") this.checkChain(expr);
    }
    return this.found.sort(SourceOrder.bySpan);
  }

  /** Each name a `{ field: value }` writes, against the struct it builds */
  private checkInitializer(init: TExpressionOf<"structInitializer">): void {
    const typeText = StructInitializerType.valueTypeAt(
      ValuePositions.at(this.positions, init),
    );
    if (typeText === null) return;
    const cName = this.context.program.cTypeNameAt(
      this.context.sourceFile,
      typeText,
      init.span,
    );
    for (const field of init.fields) {
      this.check(cName, field.name, field);
    }
  }

  /**
   * Each `.name` step whose prefix is a struct. A chain is reported once: the
   * typer gives no type past a field the struct does not declare.
   */
  private checkChain(chain: TExpressionOf<"postfix">): void {
    const steps = OperandTyper.chainOf(chain, this.context).steps;
    for (const [index, step] of steps.entries()) {
      const cName = UndeclaredFieldAnalyzer.structPrefixOf(step);
      if (cName !== null && step.member !== null) {
        this.check(cName, step.member, chain.ops[index]);
      }
    }
  }

  /** The C name of the type a field step's prefix has, when it may be a struct */
  private static structPrefixOf(step: IChainStep): string | null {
    const before = step.before;
    if (step.property !== null || step.beforeNamesType) return null;
    if (before === null || before.dimensions.length > 0) return null;
    return before.bitmapTypeName === null ? before.typeName : null;
  }

  /** `name` is not a field of the cnx struct `cName` */
  private check(cName: string, name: string, at: ISyntaxNode): void {
    const struct = this.context.program.symbolByCName(cName);
    if (struct?.kind !== "struct" || struct.fields.has(name)) return;
    this.found.push({
      code: "E0963",
      span: at.span,
      declaredAt: BindingSite.ofCName(cName, this.context),
      message: `'${struct.cnxScopedName}' has no field '${name}'`,
      helpText: UndeclaredFieldAnalyzer.helpFor(struct),
    });
  }

  private static helpFor(struct: IStructSymbol): string {
    const names = [...struct.fields.keys()];
    return names.length === 0
      ? `'${struct.cnxScopedName}' declares no fields.`
      : `'${struct.cnxScopedName}' declares: ${names.join(", ")}.`;
  }
}

export default UndeclaredFieldAnalyzer;
