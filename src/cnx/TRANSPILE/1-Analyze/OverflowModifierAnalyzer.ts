/**
 * ADR-044 overflow modifiers: where a `clamp` or `wrap` may stand (E0955).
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
 * Every type position comes from `DeclarationParts`, and a cast's through
 * `ExpressionNodes`, each carrying the modifier written on it, so this file
 * keeps no list of the places a modifier can be written.
 */

import BindingSite from "../../utils/BindingSite";
import DeclarationParts from "../../utils/DeclarationParts";
import EssentialCategory from "../../utils/EssentialCategory";
import ExpressionNodes from "../../utils/ExpressionNodes";
import OperandTyper from "../../utils/OperandTyper";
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
    if (typed !== null && EssentialCategory.isInteger(typed.category)) return;
    const declaredAt = OverflowModifierAnalyzer.isNamed(type)
      ? BindingSite.ofCName(typed?.typeName ?? null, this.context)
      : undefined;
    this.found.push({
      code: "E0955",
      span: type.span,
      ...(declaredAt ? { declaredAt } : { aboutItsPosition: true }),
      message: `'${part.overflow}' cannot stand on '${type.text}', which is not an integer type`,
      helpText:
        "A `clamp` or `wrap` decides what an integer does when an operation leaves its range, so it stands only on an integer type: u8 to u64, i8 to i64, or a C integer type. Remove it (ADR-044).",
    });
  }

  /** A type a declaration elsewhere names, so the error is about that one */
  private static isNamed(type: TTypeSyntax): boolean {
    switch (type.kind) {
      case "array":
        return OverflowModifierAnalyzer.isNamed(type.element);
      case "user":
      case "scoped":
      case "global":
      case "qualified":
        return true;
      default:
        return false;
    }
  }
}

export default OverflowModifierAnalyzer;
