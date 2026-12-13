import type IOverflowBoundsSyntax from "../types/syntax/IOverflowBoundsSyntax";
import type TExpression from "../types/syntax/TExpression";
import type TSyntaxPart from "../types/syntax/TSyntaxPart";
import type TTypeSyntax from "../types/syntax/TTypeSyntax";
import type TOverflowBehavior from "../types/TOverflowBehavior";

/** The types and expressions written inside one type: an array's element and dimensions, a template's type arguments */
class TypeParts {
  /** The part for one written type, with the `clamp` or `wrap` written on it and that modifier's bounds */
  static part(
    type: TTypeSyntax,
    overflow: TOverflowBehavior | null,
    overflowBounds: IOverflowBoundsSyntax | null,
  ): TSyntaxPart {
    return { kind: "type", type, overflow, overflowBounds };
  }

  /**
   * Everything inside one type part: the bounds its modifier carries, as
   * constant parts (ADR-044), then what its type holds. A walk that
   * descends into a type part reads this, so a name in `clamp(0, COUNT - 1)`
   * is reached wherever a name in `u8[COUNT - 1]` is.
   */
  static inside(
    part: Extract<TSyntaxPart, { kind: "type" }>,
  ): readonly TSyntaxPart[] {
    const bounds = part.overflowBounds;
    return [
      ...(bounds === null
        ? []
        : [TypeParts.constant(bounds.low), TypeParts.constant(bounds.high)]),
      ...TypeParts.of(part.type),
    ];
  }

  static of(type: TTypeSyntax): readonly TSyntaxPart[] {
    switch (type.kind) {
      case "array":
        // A modifier on an array is its declaration's, on the array's part
        return [
          TypeParts.part(type.element, null, null),
          ...TypeParts.dimensions(type.dimensions),
        ];
      case "template":
        return type.arguments.flatMap((argument): TSyntaxPart[] =>
          // A C++ template argument: cnx writes no modifier inside one
          argument.kind === "type"
            ? [TypeParts.part(argument.type, null, null)]
            : [],
        );
      case "primitive":
      case "string":
      case "scoped":
      case "global":
      case "qualified":
      case "user":
      case "void":
      case "missing":
        return [];
      default: {
        const unhandled: never = type;
        return unhandled;
      }
    }
  }

  static dimensions(
    dimensions: ReadonlyArray<TExpression | null>,
  ): readonly TSyntaxPart[] {
    return dimensions.flatMap((dimension): TSyntaxPart[] =>
      dimension === null ? [] : [TypeParts.constant(dimension)],
    );
  }

  private static constant(expression: TExpression): TSyntaxPart {
    return { kind: "expression", expression, constant: true };
  }
}

export default TypeParts;
