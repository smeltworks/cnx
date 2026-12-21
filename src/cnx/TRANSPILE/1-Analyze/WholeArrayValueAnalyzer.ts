/**
 * ADR-014: an array's whole value is ADR-035's list (E0866) wherever a whole
 * array is taken -- a declaration, a field, an assignment target and a
 * parameter (#1760 review, 2026-09-28). A parameter also takes an array,
 * which is passed by reference; a scalar there was a one-element buffer
 * (#2157). A declaration's is 1.2's `ArrayForm`
 * and `ArrayDeclarationAnalyzer`; every other position is here.
 *
 * #1782: an assignment target was asked only whether a struct initializer
 * stood there. Another array, a scalar, or a list of the wrong length was
 * emitted as a C array assignment (`a = b;`), which C rejects, at exit 0. A
 * field given another array (`{ data: src }`) compiled with a warning and
 * initialized one element from a pointer; a field's short list was C's
 * partial initialization, which MISRA C:2012 Rule 9.3 forbids.
 *
 * What is accepted is `ExpressionShape.givesWholeArray`, the declaration's
 * rule; a list is counted by `ArrayListCount`, the declaration's count. An
 * array value's shape and element type are the one type-assignment check's
 * (`ValidTypeAssignment`, #1498): an array is never converted, so its
 * elements are of the place's type.
 */

import BindingSite from "../../utils/BindingSite";
import ArrayListCount from "./helpers/ArrayListCount";
import SourceOrder from "../../utils/SourceOrder";
import StructInitializerType from "./helpers/StructInitializerType";
import ExpressionChildren from "../../utils/ExpressionChildren";
import ExpressionShape from "../../utils/ExpressionShape";
import OperandTyper from "../../utils/OperandTyper";
import ArrayValueRule from "../../utils/ArrayValueRule";
import ForHeaderVariable from "../../utils/ForHeaderVariable";
import TypeText from "../../utils/TypeText";
import type TTypeSyntax from "../../types/syntax/TTypeSyntax";
import StringUtils from "../../utils/StringUtils";
import type IValuePosition from "../../types/IValuePosition";
import type IValuePositions from "../../types/IValuePositions";
import type TExpression from "../../types/syntax/TExpression";
import type IArrayDeclarationError from "./types/IArrayDeclarationError";
import type IAnalysisContext from "./types/IAnalysisContext";
import type TZeroConstant from "./types/TZeroConstant";

class WholeArrayValueAnalyzer {
  public constructor(
    private readonly context: IAnalysisContext,
    private readonly isZeroConstant: TZeroConstant,
  ) {}

  public analyze(positions: IValuePositions): IArrayDeclarationError[] {
    const found: IArrayDeclarationError[] = [];
    // A value's operands stand in its position too; only the value is asked
    const asked = new Set<TExpression>();
    for (const [value, at] of positions.positions) {
      if (asked.has(value)) continue;
      const declared = positions.sites.get(value)?.site;
      if (
        declared?.kind === "declaration" &&
        WholeArrayValueAnalyzer.isArrayCopy(value, at)
      ) {
        WholeArrayValueAnalyzer.markAsked(value, at, positions, asked);
        found.push(...this.arrayCopy(value));
        continue;
      }
      if (declared?.kind === "return" && at.isArray && at.listDepth === 0) {
        WholeArrayValueAnalyzer.markAsked(value, at, positions, asked);
        found.push(...this.returned(value, at, declared.function.returnType));
        continue;
      }
      if (!StructInitializerType.takesWholeArrayAt(at)) continue;
      WholeArrayValueAnalyzer.markAsked(value, at, positions, asked);
      // A string field is an array to the symbol table but takes a string;
      // only a struct initializer is asked there, as before #1782
      if (at.dimensions.length === 0 && value.kind !== "structInitializer") {
        continue;
      }
      // #2157: an argument passes an array by reference, so an array value
      // is one too -- and so is each arm of a ternary of arrays. #1209: an
      // assignment copies one in element by element. Its shape and element
      // type are the one type-assignment check's (#1498)
      const site = positions.sites.get(value)?.site;
      const passesArray =
        (site?.kind === "argument" || site?.kind === "assignment") &&
        OperandTyper.arrayArms(value, this.context) !== null;
      if (!passesArray) found.push(...this.check(value, at));
    }
    found.push(...this.forClauseArrays(positions));
    return found.sort(SourceOrder.bySpan);
  }

  /**
   * #1782: a whole array is copied element by element, a block a `for`
   * clause cannot hold, and #1823 keeps a `for` header to scalars (E0917).
   * A clause's assignment has no position, so it is found by its site.
   */
  private forClauseArrays(
    positions: IValuePositions,
  ): IArrayDeclarationError[] {
    const found: IArrayDeclarationError[] = [];
    for (const [value, at] of positions.sites) {
      const site = at.site;
      if (site.kind !== "assignment" || site.assignment.value !== value) {
        continue;
      }
      const assignment = site.assignment;
      if (assignment.compound !== null) continue;
      if ((positions.positions.get(value)?.dimensions.length ?? 0) > 0) {
        continue;
      }
      const target = assignment.target;
      if (
        OperandTyper.wholeArrayDimensions(target, this.context).length === 0
      ) {
        continue;
      }
      found.push({
        code: "E0917",
        span: target.span,
        declaredAt: BindingSite.ofChain(target, this.context),
        message: ForHeaderVariable.assignmentMessage(target.written),
        helpText: ForHeaderVariable.ASSIGNMENT_HELP,
      });
    }
    return found;
  }

  /**
   * #1209 (ADR-035): a function's array declared from anything but a list
   * or a string literal -- 1.2 left it here, since only its type says
   * whether it is an array. 1.2 rejects one at file scope, or of an
   * inferred size.
   */
  private static isArrayCopy(value: TExpression, at: IValuePosition): boolean {
    return (
      at.isDeclaration &&
      at.isArray &&
      at.listDepth === 0 &&
      ExpressionShape.isArrayValue(value)
    );
  }

  /**
   * #1209: a declaration or a return type copies another array, which the
   * one type-assignment check holds to its shape and element type (#1498);
   * a value that is no array copies nothing
   */
  private arrayCopy(value: TExpression): IArrayDeclarationError[] {
    if (OperandTyper.arrayArms(value, this.context) !== null) return [];
    return [
      {
        code: "E0866",
        span: value.span,
        message: ArrayValueRule.notAnArrayMessage(value),
        helpText: ArrayValueRule.NOT_AN_ARRAY_HELP,
      },
    ];
  }

  /**
   * #1209: a function's array return is copied into the caller's buffer, so
   * the value has the return type's shape and element type, or is a list of
   * its count, as a declaration's initializer is (ADR-035). A list counted
   * against a C header typedef's sizes is about the typedef, as a
   * declaration's is.
   */
  private returned(
    value: TExpression,
    at: IValuePosition,
    returnType: TTypeSyntax,
  ): IArrayDeclarationError[] {
    const dimensions = at.dimensions;
    const element =
      at.typeText === null ? null : TypeText.withoutDimensions(at.typeText);
    if (value.kind === "arrayInitializer") {
      const declaredAt = BindingSite.ofTypedefShape(
        returnType,
        at.typeText,
        this.context,
      );
      return ArrayListCount.mismatches(
        value,
        dimensions,
        element,
        this.context,
        this.isZeroConstant,
      ).map((error) =>
        declaredAt === undefined ? error : { ...error, declaredAt },
      );
    }
    if (ExpressionShape.isStringLiteral(value)) {
      return this.check(value, at);
    }
    return this.arrayCopy(value);
  }

  private check(
    value: TExpression,
    at: IValuePosition,
  ): IArrayDeclarationError[] {
    const element =
      at.typeText === null ? null : TypeText.withoutDimensions(at.typeText);
    if (value.kind === "arrayInitializer") {
      return ArrayListCount.mismatches(
        value,
        at.dimensions,
        element,
        this.context,
        this.isZeroConstant,
      );
    }
    if (!ExpressionShape.givesWholeArray(value, element)) {
      return [ArrayListCount.notAList(value)];
    }
    return element === "char"
      ? WholeArrayValueAnalyzer.terminated(value, at.dimensions[0])
      : [];
  }

  /**
   * #2484 review: a header's `char` array is a C string, read by `strcmp`, so
   * a literal must leave room for its terminator. C takes `char t[3] = "cfg"`
   * with none, and a comparison then reads past the field (E0864).
   */
  private static terminated(
    value: TExpression,
    size: number | string | undefined,
  ): IArrayDeclarationError[] {
    if (value.kind !== "literal" || typeof size !== "number") return [];
    const length = StringUtils.literalLength(value.text);
    if (length < size) return [];
    return [
      {
        code: "E0864",
        span: value.span,
        message: `String literal (${length} chars) and its terminator exceed char[${size}]`,
        helpText: `Widen the header's array to char[${length + 1}], or shorten the value.`,
      },
    ];
  }

  private static markAsked(
    value: TExpression,
    at: IValuePosition,
    positions: IValuePositions,
    asked: Set<TExpression>,
  ): void {
    asked.add(value);
    for (const child of ExpressionChildren.of(value)) {
      // Only an operand stands in its value's position; a call's argument is
      // asked at its parameter's
      if (positions.positions.get(child) !== at) continue;
      WholeArrayValueAnalyzer.markAsked(child, at, positions, asked);
    }
  }
}

export default WholeArrayValueAnalyzer;
