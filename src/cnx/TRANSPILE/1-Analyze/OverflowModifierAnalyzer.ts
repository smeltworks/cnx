/**
 * ADR-044 overflow modifiers: where a `clamp` or `wrap` may stand (E0955),
 * and whether a bounded one's bounds are valid (E0954, E0955).
 *
 * #1988. A modifier on a type that is not an integer was accepted and dropped:
 * `mut wrap bool flag <- false;`, `mut clamp f32 level <- 0.0;`, a `wrap` on
 * an enum, a bitmap, a struct, a string, a `void` or struct result and
 * `(wrap f32)x` all exited 0 with the modifier gone. A `clamp` or `wrap`
 * decides what an integer operation does when its result leaves the type, so
 * it means something only on an integer, and on any other type it is E0955.
 *
 * "An integer" is the written type's essential category, signed or unsigned
 * (`EssentialCategory.isInteger`), read off `OperandTyper.typeOfWritten`, the
 * one resolution of a written type. A C header's integer typedef is one
 * (`wrap uint8_t a` wraps and `clamp size_t s` calls a clamp helper), so it
 * keeps its modifier; an array's elements decide for the array.
 *
 * #2602. A bounded modifier's bounds are read as 1.4 settled them
 * (`IProgram.overflowBoundsAt`), never folded here. Each is a value fixed at
 * compile time, or E0955 says why it is not; then `low` is not above `high`,
 * each fits the type, and together they are not the type's own limits, or
 * E0954 says which.
 *
 * Every type position comes from `DeclarationParts`, and a cast's through
 * `ExpressionNodes`, each carrying the modifier written on it, so this file
 * keeps no list of the places a modifier can be written.
 */

import BindingSite from "../../utils/BindingSite";
import ConstantDiagnostics from "./helpers/ConstantDiagnostics";
import DeclarationParts from "../../utils/DeclarationParts";
import EssentialCategory from "../../utils/EssentialCategory";
import ESourceLanguage from "../../utils/types/ESourceLanguage";
import ExpressionNodes from "../../utils/ExpressionNodes";
import OperandTyper from "../../utils/OperandTyper";
import OverflowBounds from "../../utils/OverflowBounds";
import TypeCheckUtils from "../../utils/TypeCheckUtils";
import invariant from "../../utils/invariant";
import type IOperandType from "../../types/IOperandType";
import type ISourceSite from "../../types/ISourceSite";
import type IOverflowBounds from "../../types/IOverflowBounds";
import type TOverflowBehavior from "../../types/TOverflowBehavior";
import type TSettledBound from "../../types/TSettledBound";
import type IOverflowBoundsSyntax from "../../types/syntax/IOverflowBoundsSyntax";
import type TExpression from "../../types/syntax/TExpression";
import type IProgramSyntax from "../../types/syntax/IProgramSyntax";
import type TSyntaxPart from "../../types/syntax/TSyntaxPart";
import type TTypeSyntax from "../../types/syntax/TTypeSyntax";
import type IAnalysisContext from "./types/IAnalysisContext";
import type IOverflowModifierError from "./types/IOverflowModifierError";

class OverflowModifierAnalyzer {
  private readonly found: IOverflowModifierError[] = [];

  public constructor(private readonly context: IAnalysisContext) {}

  public analyze(program: IProgramSyntax): IOverflowModifierError[] {
    for (const member of program.members) {
      for (const part of DeclarationParts.of(member.declaration)) {
        this.check(part);
        for (const node of ExpressionNodes.of(part)) {
          for (const named of ExpressionNodes.namedTypes(node)) {
            this.check(named);
          }
        }
      }
    }
    return this.found;
  }

  private check(part: TSyntaxPart): void {
    if (part.kind !== "type" || part.overflow === null) return;
    const type = part.type;
    const typed = OperandTyper.typeOfWritten(type, this.context, type.span);
    if (typed === null || !EssentialCategory.isInteger(typed.category)) {
      this.notInteger(part.overflow, type, typed);
      return;
    }
    if (part.overflowBounds !== null) {
      this.checkBounds(
        part.overflow,
        part.overflowBounds,
        typed,
        OverflowModifierAnalyzer.elementOf(type).text,
      );
    }
  }

  /**
   * E0955 for a type that is not an integer, or a header's type cnx does
   * not read (#2726 review): a pointer, or one built through a macro, where
   * cnx cannot tell that it is an integer rather than knowing it is not.
   * Whether the type is named and where it is declared are one answer, the
   * name `OperandTyper.writtenTypeName` resolves.
   */
  private notInteger(
    overflow: TOverflowBehavior,
    type: TTypeSyntax,
    typed: IOperandType | null,
  ): void {
    const element = OverflowModifierAnalyzer.elementOf(type);
    const named = OperandTyper.writtenTypeName(
      element,
      this.context,
      element.span,
    );
    const declaration =
      named === null
        ? undefined
        : BindingSite.declarationOfCName(named.name, this.context);
    // A file that includes a foreign header may name a type no header cnx
    // read declares, `FILE` the standing example; anywhere else a named type
    // is declared, or `UndeclaredTypeAnalyzer` stopped 2.1 before this
    invariant(
      named === null ||
        declaration !== undefined ||
        this.context.includesForeignHeader,
      `2.1 places every named type before ADR-044's check ('${type.text}')`,
    );
    const unread =
      typed === null &&
      named !== null &&
      declaration?.sourceLanguage !== ESourceLanguage.Cnx;
    this.found.push({
      code: "E0955",
      span: type.span,
      ...(declaration
        ? { declaredAt: BindingSite.ofSymbol(declaration) }
        : { aboutItsPosition: true }),
      message: unread
        ? `'${overflow}' cannot stand on '${type.text}', which cnx does not read as an integer type`
        : `'${overflow}' cannot stand on '${type.text}', which is not an integer type`,
      helpText: unread
        ? "A `clamp` or `wrap` stands only on a type cnx reads as an integer, and cnx does not read a header's pointer, or a type it cannot see through, such as one a macro builds. Remove it, or write a cnx or C integer type (ADR-044)."
        : "A `clamp` or `wrap` decides what an integer does when an operation leaves its range, so it stands only on an integer type: u8 to u64, i8 to i64, or a C integer type other than plain `char`. Remove it (ADR-044).",
    });
  }

  /**
   * The bounds as 1.4 settled them: each fixed at compile time (E0955), then
   * valid for the type (E0954). One report per modifier, the first that holds.
   */
  private checkBounds(
    overflow: TOverflowBehavior,
    syntax: IOverflowBoundsSyntax,
    typed: IOperandType,
    typeText: string,
  ): void {
    const settled = this.context.program.overflowBoundsAt(
      this.context.sourceFile,
      syntax.span,
    );
    invariant(settled, "1.4 settles every bounds 1.2 lowered");
    if (!this.fixed(overflow, syntax.low, settled.low)) return;
    if (!this.fixed(overflow, syntax.high, settled.high)) return;
    const cause = OverflowModifierAnalyzer.invalidBecause(
      overflow,
      settled,
      typed,
      typeText,
    );
    if (cause === null) return;
    this.found.push({
      code: "E0954",
      span: syntax.span,
      ...this.aboutOperands([syntax.low, syntax.high]),
      message: `'${overflow}${syntax.written}' on '${typeText}' has invalid bounds: ${cause.message}`,
      helpText: `${cause.help} (ADR-044).`,
    });
  }

  /**
   * Whether a bound has a value. When it has none, E0955 says why -- unless
   * the reason is another code's (an undeclared name is E0427's, a zero
   * divisor E0800's), which reports it instead, so it is said once.
   */
  private fixed(
    overflow: TOverflowBehavior,
    expr: TExpression,
    bound: TSettledBound | null,
  ): boolean {
    invariant(bound, "1.4 settles both bounds");
    if (bound.kind === "value") return true;
    if (bound.kind === "overflow") {
      // ADR-044, "Values fixed at compile time": arithmetic that would clamp
      // or wrap there is rejected, a bound's as an array dimension's
      this.found.push({
        code: "E0910",
        span: expr.span,
        ...this.aboutOperands([expr]),
        message: `The bound '${expr.written}' of a '${overflow}' overflows ${bound.typeName} at compile time: ${ConstantDiagnostics.OVERFLOW_CAUSE}`,
        helpText: ConstantDiagnostics.OVERFLOW_HELP,
      });
      return false;
    }
    const why = ConstantDiagnostics.why(bound);
    if (why !== null) {
      this.found.push({
        code: "E0955",
        span: expr.span,
        ...this.aboutOperands([expr]),
        message: `the bound '${expr.written}' of a '${overflow}' is not a value fixed at compile time: ${why}`,
        helpText:
          "Each bound is a value fixed at compile time: a literal, a name without `mut`, or arithmetic over them (ADR-044).",
      });
    }
    return false;
  }

  /**
   * Why two settled bounds are not valid on the type, or null: `low` above
   * `high`, a bound the type cannot hold, or the type's own limits, which is
   * the bare modifier written a second way. A C integer whose width the
   * target decides and no header fixes has no limits to hold the bounds to.
   */
  private static invalidBecause(
    overflow: TOverflowBehavior,
    bounds: IOverflowBounds,
    typed: IOperandType,
    typeText: string,
  ): { message: string; help: string } | null {
    const low = OverflowBounds.valueOf(bounds.low)!;
    const high = OverflowBounds.valueOf(bounds.high)!;
    if (low > high) {
      return {
        message: `the low bound, ${low}, is above the high bound, ${high}`,
        help: `Write the lower bound first, \`${overflow}(low, high)\``,
      };
    }
    if (typed.bitWidth === null) return null;
    const [min, max] = TypeCheckUtils.rangeOfWidth(
      typed.category === "signed",
      typed.bitWidth,
    );
    const outside = [low, high].find((bound) => bound < min || bound > max);
    if (outside !== undefined) {
      return {
        message: `${outside} does not fit '${typeText}', which holds ${min} to ${max}`,
        help: `Use bounds '${typeText}' can hold, or a wider type`,
      };
    }
    if (low === min && high === max) {
      return {
        message: `${low} to ${high} is the whole range of '${typeText}'`,
        help: "Write the bare modifier, which means the same",
      };
    }
    return null;
  }

  /**
   * What a bound's error is about: the declaration of a name it reads, as
   * E0910's on an array dimension is, else the bound where it is written
   */
  private aboutOperands(
    operands: readonly TExpression[],
  ): { declaredAt: ISourceSite } | { aboutItsPosition: true } {
    const declaredAt = BindingSite.ofOperands(operands, this.context);
    return declaredAt ? { declaredAt } : { aboutItsPosition: true };
  }

  /** The type each element holds: an array's bounds are its elements' */
  private static elementOf(type: TTypeSyntax): TTypeSyntax {
    return type.kind === "array"
      ? OverflowModifierAnalyzer.elementOf(type.element)
      : type;
  }
}

export default OverflowModifierAnalyzer;
