import BareEnumMemberAnalyzer from "../BareEnumMemberAnalyzer";
import ExpressionShape from "../../../utils/ExpressionShape";
import OperandTyper from "../../../utils/OperandTyper";
import NumberPointerConversion from "./NumberPointerConversion";
import ScalarPlace from "./ScalarPlace";
import EnumValueResolver from "../EnumValueResolver";
import StructConversion from "./StructConversion";
import type ITypeAssignmentPlaceShape from "../../../types/ITypeAssignmentPlaceShape";
import type ITypeAssignmentFacts from "../../../types/ITypeAssignmentFacts";
import type IOperandType from "../../../types/IOperandType";
import type TTypeAssignmentValue from "../../../types/TTypeAssignmentValue";
import type TEnumValueKind from "../../../types/TEnumValueKind";
import type TExpression from "../../../types/syntax/TExpression";
import type IAnalysisContext from "../types/IAnalysisContext";

/**
 * What `ValidTypeAssignment` is given for a value and its place (#1498): the value as
 * `TTypeAssignmentValue`, and what 2.1 knows of each side besides its type
 * (`ITypeAssignmentFacts`). Every rule that asks `ValidTypeAssignment` builds its inputs here, so
 * one value is never described two ways.
 */
const UNRESOLVED: TEnumValueKind = { kind: "unresolved" };

class TypeAssignmentInputs {
  /** What `ValidTypeAssignment` judges for `leaf`: its type, or why it has none */
  static value(
    leaf: TExpression,
    context: IAnalysisContext,
  ): TTypeAssignmentValue {
    const type = OperandTyper.typeOf(leaf, context);
    if (type !== null) {
      return {
        kind: "typed",
        type,
        evaluated: ExpressionShape.isEvaluated(leaf),
      };
    }
    if (leaf.kind === "structInitializer") {
      return { kind: "untypedLiteral", literal: "struct" };
    }
    if (leaf.kind === "arrayInitializer") {
      return { kind: "untypedLiteral", literal: "list" };
    }
    if (leaf.kind === "literal" && leaf.literalKind === "string") {
      return { kind: "untypedLiteral", literal: "string" };
    }
    if (leaf.kind === "literal" && leaf.literalKind === "null") {
      return { kind: "untypedLiteral", literal: "null" };
    }
    if (TypeAssignmentInputs.readsHeaderValue(leaf, context))
      return { kind: "leftToC" };
    if (
      leaf.kind === "identifier" &&
      BareEnumMemberAnalyzer.namesBareMember(leaf, context)
    ) {
      return { kind: "bareEnumMember" };
    }
    if (TypeAssignmentInputs.isConstant(leaf, context))
      return { kind: "constant" };
    return TypeAssignmentInputs.namesHeaderMacro(leaf, context)
      ? { kind: "leftToC" }
      : { kind: "cnxUntyped" };
  }

  /**
   * Whether C types `leaf`, which cnx reads no type of: a header's value, or
   * a value reached through a header's type cnx does not read -- an element
   * of a pointer typedef (#2497), `data[i]` on a `CsiBytes data`
   */
  private static readsHeaderValue(
    leaf: TExpression,
    context: IAnalysisContext,
  ): boolean {
    if (OperandTyper.rootOfTarget(leaf, context)?.kind === "foreign") {
      return true;
    }
    return OperandTyper.chainOf(leaf, context).steps.some(
      (step) => step.before?.unreadHeaderType === true,
    );
  }

  /**
   * Whether `leaf` is a header's macro, or a call of one, which the
   * preprocessor expands: `WIDGET_SCALE(4)`. A header's integer macro is a
   * constant, which `isConstant` reads first.
   */
  private static namesHeaderMacro(
    leaf: TExpression,
    context: IAnalysisContext,
  ): boolean {
    const root = leaf.kind === "postfix" ? leaf.primary : leaf;
    return (
      root.kind === "identifier" &&
      context.program.seesHeaderMacro(context.sourceFile, root.name)
    );
  }

  /**
   * Whether `leaf` is a number cnx gives no declared type: a chain whose
   * last step reads a length property, as the typer recorded it, or a
   * header's integer macro
   */
  private static isConstant(
    leaf: TExpression,
    context: IAnalysisContext,
  ): boolean {
    if (OperandTyper.chainOf(leaf, context).steps.at(-1)?.property) {
      return true;
    }
    return (
      leaf.kind === "identifier" &&
      context.program.headerMacro(context.sourceFile, leaf.name)?.kind ===
        "integer"
    );
  }

  /**
   * Reports the pair in the author's own spelling: the value as written, and
   * the place's type as its position or cast writes it
   */
  /**
   * What 2.1 knows of a value besides its type: the struct it is, the C
   * pointer it holds, the number it is, and whether it is a string, each
   * as the rule that owns it answers (`StructConversion`,
   * `NumberPointerConversion`)
   */
  static valueFacts(
    leaf: TExpression,
    value: TTypeAssignmentValue,
    context: IAnalysisContext,
  ): ITypeAssignmentFacts {
    const typed = value.kind === "typed" ? value.type : null;
    const held = NumberPointerConversion.heldPointer(leaf, typed, context);
    return {
      struct: StructConversion.structOf(typed, context),
      pointer:
        held === null ? null : { text: held.text, declared: held.declared },
      number: NumberPointerConversion.numberName(leaf, typed, context),
      string: OperandTyper.isStringValue(leaf, context),
      enumValue: TypeAssignmentInputs.enumValue(leaf, typed, context),
      enumType: null,
    };
  }

  /**
   * What 2.1 knows of a place besides its type, as `valueFacts` says. A
   * `string<N>` is a whole string's place only where the whole string is
   * written: a list element of a string array is E0866's (ADR-035), and a
   * write into a string's characters, `s[0, 2] <-`, is E0928's (ADR-045).
   * A window -- a slice or a bit range written -- holds its element's type
   */
  static placeFacts(
    place: IOperandType,
    how: ITypeAssignmentPlaceShape,
    context: IAnalysisContext,
  ): ITypeAssignmentFacts {
    return {
      struct: StructConversion.structOf(place, context),
      pointer: NumberPointerConversion.pointerPlace(place, context),
      // A window of an array lands one value of its element type, whatever
      // its size (ADR-007): a string there is E0914 at the element's type
      number: ScalarPlace.numberType(
        how.window ? { ...place, dimensions: [] } : place,
      ),
      string:
        place.stringCapacity !== null &&
        place.dimensions.length === 0 &&
        how.wholeString,
      enumValue: UNRESOLVED,
      enumType:
        place.category === "enum" && place.dimensions.length === 0
          ? place.enumTypeName
          : null,
    };
  }

  /**
   * A value's kind as ADR-017 reads it (`EnumValueResolver`). A value the
   * typer does not type is an integer when it folds to one -- a header's
   * integer macro (ADR-024, #2424) -- and a member path that names nothing
   * is a value of no enum; any other is unresolved, which E0427 judges
   */
  private static enumValue(
    leaf: TExpression,
    typed: IOperandType | null,
    context: IAnalysisContext,
  ): TEnumValueKind {
    const kind = EnumValueResolver.kindOf(typed);
    if (kind.kind !== "unresolved") return kind;
    if (EnumValueResolver.isPureMemberPath(leaf)) return { kind: "other" };
    const folded = OperandTyper.constantResultOf(leaf, context);
    return folded.kind === "value" && folded.typeName !== "bool"
      ? { kind: "integer" }
      : UNRESOLVED;
  }

  /**
   * The facts of a C function's pointer parameter, which C takes an
   * object's address for: `where` says it as a message does (ADR-046)
   */
  static pointerParameter(
    where: string,
    declared: string,
  ): ITypeAssignmentFacts {
    return {
      struct: null,
      pointer: { text: where, declared },
      number: null,
      string: false,
      enumValue: UNRESOLVED,
      enumType: null,
    };
  }
}

export default TypeAssignmentInputs;
