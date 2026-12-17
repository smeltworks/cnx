import AnonymousStructName from "./AnonymousStructName";
import OperandTyper from "./OperandTyper";
import type IChainStep from "../types/IChainStep";
import type IOperandType from "../types/IOperandType";
import type ITypingContext from "../types/ITypingContext";
import type TExpression from "../types/syntax/TExpression";

/**
 * Where a value of a struct type with no name is written from (#2602).
 *
 * A header may write a struct or union type with no name, as a member's type
 * (`struct { uint32_t hz; } timings;`) or a variable's
 * (`extern struct { uint8_t a; } loose;`). Every spelling of such a type
 * declares a new one, and no two of them are compatible (C11 6.2.7), so a
 * value of it is written as a member of the nearest enclosing place whose
 * type has a name: its holder. 2.1 rejects a value no holder encloses
 * (E0968), and 2.2 plans the holder of each one that is written; both ask
 * this, so they cannot disagree.
 */
class UnnamedHolder {
  /** Whether a place's type is a struct or union with no name, or an array of one */
  static isUnnamed(destination: IOperandType | null): boolean {
    const typeName = destination?.typeName ?? null;
    // An array's dimensions are its own, not its element type's spelling
    return typeName !== null && AnonymousStructName.is(typeName);
  }

  /**
   * The index of the target's last step entered from a single struct or union
   * whose type has a name, or -1 when no step is
   */
  static stepOf(steps: readonly IChainStep[]): number {
    for (let at = steps.length - 1; at >= 0; at--) {
      if (UnnamedHolder.isNamedStruct(steps[at].before)) return at;
    }
    return -1;
  }

  /** Whether some place enclosing the target has a type with a name */
  static encloses(target: TExpression, typing: ITypingContext): boolean {
    return (
      UnnamedHolder.stepOf(OperandTyper.chainOf(target, typing).steps) !== -1
    );
  }

  /** A single struct or union whose type has a name */
  private static isNamedStruct(type: IOperandType | null): boolean {
    return (
      type?.typeName != null &&
      type.dimensions.length === 0 &&
      !AnonymousStructName.is(type.typeName)
    );
  }
}

export default UnnamedHolder;
