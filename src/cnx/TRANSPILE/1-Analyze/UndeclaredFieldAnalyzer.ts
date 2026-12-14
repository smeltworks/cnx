/**
 * #2061: a name a struct does not declare, written as one of its fields.
 *
 * A struct initializer names fields (`{ x: 1, z: 2 }`) and a chain reads or
 * writes one (`a.z`). Each was emitted as written at exit 0, and the compiler
 * rejected the C: `'P' has no member named 'z'`. A bitmap has this rule
 * already (E0882); a struct had none.
 *
 * One question at both positions: does the struct declare the name. The
 * struct is the one the position settles -- the type the initializer's
 * position gives it, or the type the typer gave a chain's prefix -- and its
 * fields are the ones 1.3 declared, wherever the struct is declared: a cnx
 * struct's, or a C header struct's as the headers that declare it read.
 *
 * A header struct is asked only where its fields are every member it holds,
 * which 1.3 records (`membersListed`): not one with a member its header's
 * text does not show, an unnamed one or one a macro writes, and not a C++
 * class, whose members include its functions and what it inherits.
 *
 * Not this rule's: a length property (E0867); a member of a value with no
 * members (E0927); a bitmap's member (E0882).
 *
 * Error code:
 * - E0963: a field the struct does not declare
 */
import BindingSite from "../../utils/BindingSite";
import type ISourceSite from "../../types/ISourceSite";
import ExpressionNodes from "../../utils/ExpressionNodes";
import OperandTyper from "../../utils/OperandTyper";
import ProgramAccesses from "../../utils/ProgramAccesses";
import SourceOrder from "../../utils/SourceOrder";
import type IChainStep from "../../types/IChainStep";
import type IValuePositions from "../../types/IValuePositions";
import type IOperandType from "../../types/IOperandType";
import HeaderReading from "../../utils/HeaderReading";
import type ISyntaxNode from "../../types/syntax/ISyntaxNode";
import type IProgramSyntax from "../../types/syntax/IProgramSyntax";
import type TExpressionOf from "../../types/syntax/TExpressionOf";
import StructInitializerType from "./helpers/StructInitializerType";
import ValuePositions from "./helpers/ValuePositions";
import type IAnalysisContext from "./types/IAnalysisContext";
import type IUndeclaredFieldError from "./types/IUndeclaredFieldError";

class UndeclaredFieldAnalyzer {
  private readonly found: IUndeclaredFieldError[] = [];

  public constructor(
    private readonly context: IAnalysisContext,
    private readonly positions: IValuePositions,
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

  /**
   * Each name a `{ field: value }` writes, against the struct it builds: the
   * type the walk settled where it stands. An assignment's target or a
   * parameter is already a C name, which resolving its spelling again at the
   * initializer took for a scope's own type of that name.
   */
  private checkInitializer(init: TExpressionOf<"structInitializer">): void {
    const candidates = StructInitializerType.candidatesAt(
      ValuePositions.at(this.positions.positions, init),
      this.positions.sites.get(init),
      init.span,
      this.context,
    );
    const cName =
      candidates?.find((c) => this.declaredFields(c, null) !== null) ?? null;
    if (cName === null) return;
    for (const field of init.fields) {
      this.check(cName, null, field.name, field);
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
        this.check(cName, step.before, step.member, chain.ops[index]);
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

  /** `name` is not a field of the struct `cName`, where its fields are known */
  private check(
    cName: string,
    value: IOperandType | null,
    name: string,
    at: ISyntaxNode,
  ): void {
    const struct = this.declaredFields(cName, value);
    if (struct === null || struct.fields.includes(name)) return;
    this.found.push({
      code: "E0963",
      span: at.span,
      declaredAt: struct.declaredAt,
      message: `'${struct.name}' has no field '${name}'`,
      helpText:
        struct.fields.length === 0
          ? `'${struct.name}' declares no fields.`
          : `'${struct.name}' declares: ${struct.fields.join(", ")}.`,
    });
  }

  /**
   * The members the struct `cName` declares: a cnx struct's fields, or a
   * header struct's or union's as the file's headers read it, where those
   * fields are every member it has. Null where they are not known to be:
   * an opaque type, a struct with a member its header's text does not show,
   * a C++ class, and any other type. `declaredAt` is the declaration the
   * fields are read from: a header's, the one in the headers that read them,
   * wherever the file reaches the struct through.
   */
  private declaredFields(
    cName: string,
    value: IOperandType | null,
  ): {
    readonly name: string;
    readonly fields: readonly string[];
    readonly declaredAt: ISourceSite | undefined;
  } | null {
    const struct = this.context.program.symbolByCName(cName);
    if (struct?.kind === "struct") {
      return {
        name: struct.cnxScopedName,
        fields: [...struct.fields.keys()],
        declaredAt: BindingSite.ofSymbol(struct),
      };
    }
    if (struct !== undefined) return null;
    const reading = HeaderReading.of(
      value,
      cName,
      OperandTyper.headerReader(this.context),
    );
    if (!reading?.membersListed || reading.fields === null) return null;
    return {
      name: cName,
      fields: reading.fields.map((field) => field.name),
      declaredAt:
        reading.declaration === null
          ? undefined
          : BindingSite.ofSymbol(reading.declaration),
    };
  }
}

export default UndeclaredFieldAnalyzer;
