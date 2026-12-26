/**
 * ADR-014 struct initializers: E0357, E0358 and E0964. Where a whole array is
 * taken, a struct initializer is E0866, `WholeArrayValueAnalyzer`'s (#1782).
 *
 * ## A field written twice
 *
 * `{ x: 1, x: 2 }` states two values for one field. C keeps the last and
 * discards the first in silence, which MISRA C:2012 Rule 9.4 forbids, so the
 * value the program means is a guess (#2061). Which struct the initializer
 * builds does not matter, so E0964 is asked of every one, a header struct's
 * included, and before its type is.
 *
 * #1322. Two throws in `CodeGenerator._resolveStructInitializerTypeName`, both
 * reported as `1:0`, and one of them fired on valid code (#1277).
 *
 * ## One question, asked once
 *
 * A struct literal has no type of its own; the position it stands in supplies
 * one (`Point p <- { x: 1 }`). Where nothing does, nothing can say what struct
 * this is -- E0357. A bare `{ x: 1, y: 2 };` as an expression statement is the
 * only shape in the language that reaches it.
 *
 * ## E0356 is retired, with the syntax it rejected
 *
 * A second rule stood here: a WRITTEN type (`Point { x: 1 }`) where the
 * position already declared one was redundant. It had no reachable complement
 * -- every position that consumes a value declares a type, so the written form
 * was an error in all of them, and the one place it parsed was a bare
 * expression statement, where it built a compound literal and discarded it.
 * The grammar alternative is removed on the language owner's decision, which
 * makes `Point { x: 1 }` a parse error and leaves this rule with one question
 * rather than two.
 *
 * E0357's help therefore does not offer "write the type" as a remedy: there is
 * no type to write. The only remedy is to move the initializer somewhere a
 * type is declared.
 *
 * ## Why #1277 was a codegen bug and not this rule's business
 *
 * The "cannot infer" throw fired on three shapes that are perfectly valid:
 * `return { x: 1, y: 2 };` at file scope, the same inside a scope method, and
 * a `for` header's declaration. In each, a type WAS available and codegen
 * simply did not thread it -- the return path set an expected type only when
 * the return type was an enum, the `for` header set none at all, and the scope
 * method never recorded its return type. That is fixed at the three emission
 * sites, so the rule here sees a position that supplies a type and stays
 * silent. Relocating the throw without fixing them would have preserved a
 * rejection of valid code behind a fresh error code.
 *
 * The scope-method half was found by an invariant this card installed: a bare
 * enum member returned from a scope method reached `Internal:` rather than a
 * diagnostic, because 2.1 said the position established an enum type and
 * codegen disagreed. Two generators had open-coded the same four-step function
 * context and one was missing a line.
 */

import type INonStructTarget from "./types/INonStructTarget";
import BindingSite from "../../utils/BindingSite";
import type IProgramSyntax from "../../types/syntax/IProgramSyntax";
import ProgramAccesses from "../../utils/ProgramAccesses";
import SourceOrder from "../../utils/SourceOrder";
import type TExpression from "../../types/syntax/TExpression";
import type IFieldInitializerSyntax from "../../types/syntax/IFieldInitializerSyntax";
import StructInitializerType from "./helpers/StructInitializerType";
import ValuePositions from "./helpers/ValuePositions";
import type IValuePositions from "../../types/IValuePositions";
import IStructLiteralError from "./types/IStructLiteralError";
import AnonymousStructName from "../../utils/AnonymousStructName";
import UnnamedHolder from "../../utils/UnnamedHolder";
import type IValuePosition from "../../types/IValuePosition";
import type IValueSite from "../../types/IValueSite";
import type IAnalysisContext from "./types/IAnalysisContext";

class StructLiteralCheck {
  private readonly found: IStructLiteralError[] = [];

  public constructor(
    private readonly context: IAnalysisContext,
    private readonly walked: IValuePositions,
  ) {}

  public errors(): IStructLiteralError[] {
    return this.found;
  }

  public checkExpression(init: TExpression): void {
    if (init.kind === "arrayInitializer") {
      this.checkUnnamedList(init);
      return;
    }
    if (init.kind !== "structInitializer") return;
    this.checkWrittenOnce(init.fields);
    const at = ValuePositions.at(this.walked.positions, init);
    // The STRUCTURAL question -- "does some enclosing position supply a type?"
    // -- and deliberately not "which type", which a C-header struct's field
    // cannot answer in this pass. See `IValuePosition.supplied`.
    if (!at.supplied) {
      this.found.push({
        code: "E0357",
        span: init.span,
        aboutItsPosition: true,
        message:
          "Cannot infer struct type: nothing here says which struct this is",
        helpText:
          "Put the initializer where a type is declared -- a variable, an assignment target, a field, an argument, or a return (ADR-014).",
      });
      return;
    }
    if (this.checkUnnamedValue(init, at)) return;

    // ADR-014: where a whole array is taken, a struct initializer is not a
    // list -- E0866, `WholeArrayValueAnalyzer`'s, which ran before this.
    // `nonStructTypeOf` answers null there.

    // #1802: only a struct takes `{ field: value }`. A bitmap is its backing
    // integer wherever it is written, inside a struct or not (owner ruling
    // 2026-09-28), and a scalar's field list became a designated initializer
    // C rejects.
    const target = StructInitializerType.nonStructTypeOf(
      at,
      this.walked.sites.get(init),
      init.span,
      this.context,
    );
    if (target === null) return;
    this.found.push({
      code: "E0358",
      span: init.span,
      declaredAt: BindingSite.ofCName(target.typeName, this.context),
      message: target.isOpaqueHandle
        ? `A struct initializer cannot be a value of '${target.typeName}', an opaque handle`
        : `A struct initializer cannot be a value of '${target.typeName}', which is not a struct`,
      helpText: StructLiteralCheck.helpFor(target),
    });
  }

  /** What E0358 says to give in place of the initializer */
  private static helpFor(target: INonStructTarget): string {
    if (target.isBitmap) {
      return `A bitmap's value is its backing integer, set field by field after: '${target.typeName} v <- 0; v.<field> <- true;' (ADR-034).`;
    }
    if (target.isOpaqueHandle) {
      return `'${target.typeName}' is an opaque handle: no header defines its struct, so it has no field to name. Give it the handle a C function returns (ADR-030).`;
    }
    return `Give a value of type '${target.typeName}'; only a struct takes '{ field: value }' (ADR-014).`;
  }

  /**
   * E0968 (#2602): a struct value whose type a header writes with no name is
   * written as a member of a place whose type has a name, since nothing else
   * can spell its type. A field's value is its initializer's, and an
   * element's is its list's, which `checkUnnamedList` reports once.
   */
  private checkUnnamedValue(init: TExpression, at: IValuePosition): boolean {
    const site = this.walked.sites.get(init);
    if (at.listDepth > 0 || site === undefined) return false;
    const kind = site.site.kind;
    if (kind === "field" || kind === "declaration") return false;
    if (kind === "assignment") {
      return (
        UnnamedHolder.isUnnamed(site.destination) &&
        this.reportNoHolder(init, site.site.assignment.target, "struct value")
      );
    }
    if (!this.typesUnnamed(init, at, site)) return false;
    this.found.push({
      code: "E0968",
      span: init.span,
      aboutItsPosition: true,
      message:
        "Cannot write a struct value here: its struct type has no name, so nothing can spell it",
      helpText:
        "No value can have a struct type a header writes with no name, unless it is a member of one whose type has a name. Give the struct a tag, or a typedef that names the struct itself, in its header (ADR-014).",
    });
    return true;
  }

  /** Whether the position gives `init` a struct type with no name */
  private typesUnnamed(
    init: TExpression,
    at: IValuePosition,
    site: IValueSite,
  ): boolean {
    const candidates = StructInitializerType.candidatesAt(
      at,
      site,
      init.span,
      this.context,
    );
    return candidates?.some((name) => AnonymousStructName.is(name)) ?? false;
  }

  /** E0968: a whole array's list, whose elements' struct type has no name */
  private checkUnnamedList(list: TExpression): void {
    const site = this.walked.sites.get(list);
    if (
      site?.site.kind !== "assignment" ||
      !UnnamedHolder.isUnnamed(site.destination) ||
      ValuePositions.at(this.walked.positions, list).listDepth > 0
    ) {
      return;
    }
    this.reportNoHolder(list, site.site.assignment.target, "list");
  }

  /** E0968 at an assignment whose target no place with a named type encloses */
  private reportNoHolder(
    value: TExpression,
    target: TExpression,
    what: "struct value" | "list",
  ): boolean {
    if (UnnamedHolder.encloses(target, this.context)) return false;
    const written = target.written;
    this.found.push({
      code: "E0968",
      span: value.span,
      declaredAt: BindingSite.ofChain(target, this.context),
      message: `Cannot write a ${what} to '${written}': its struct type has no name, and no place enclosing it has one`,
      helpText:
        what === "list"
          ? `Nothing can spell a struct type a header writes with no name, except as a member of one whose type has a name. Write each element's fields ('${written}[0].<field> <- value;'), or give the struct a tag, or a typedef that names the struct itself, in its header (ADR-014).`
          : `Nothing can spell a struct type a header writes with no name, except as a member of one whose type has a name. Write each field ('${written}.<field> <- value;'), or give the struct a tag, or a typedef that names the struct itself, in its header (ADR-014).`,
    });
    return true;
  }

  /**
   * E0964: each field once, reported where it is written again, naming
   * where it was written first
   */
  private checkWrittenOnce(fields: readonly IFieldInitializerSyntax[]): void {
    const first = new Map<string, IFieldInitializerSyntax>();
    for (const field of fields) {
      const earlier = first.get(field.name);
      if (earlier === undefined) {
        first.set(field.name, field);
        continue;
      }
      this.found.push({
        code: "E0964",
        span: field.span,
        aboutItsPosition: true,
        message: `Field '${field.name}' is written twice in one initializer: first at ${earlier.span.line}:${earlier.span.column}, again here`,
        helpText:
          "Write each field once. C keeps the last value and discards the first, which MISRA C:2012 Rule 9.4 forbids.",
      });
    }
  }
}

class StructLiteralAnalyzer {
  public constructor(private readonly context: IAnalysisContext) {}

  /** #1991: reads 1.2's syntax, not the parse tree */
  public analyze(
    program: IProgramSyntax,
    positions: IValuePositions,
  ): IStructLiteralError[] {
    const check = new StructLiteralCheck(this.context, positions);
    for (const expr of ProgramAccesses.expressions(program)) {
      check.checkExpression(expr);
    }
    return check.errors().sort(SourceOrder.bySpan);
  }
}

export default StructLiteralAnalyzer;
