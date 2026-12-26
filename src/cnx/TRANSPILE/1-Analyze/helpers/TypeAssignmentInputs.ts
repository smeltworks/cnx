import BareEnumMemberAnalyzer from "../BareEnumMemberAnalyzer";
import ExpressionShape from "../../../utils/ExpressionShape";
import NumberPlace from "../../../utils/NumberPlace";
import ValidTypeAssignment from "../../../utils/ValidTypeAssignment";
import OperandTyper from "../../../utils/OperandTyper";
import NumberPointerConversion from "./NumberPointerConversion";
import EnumValueResolver from "../EnumValueResolver";
import StructConversion from "./StructConversion";
import FunctionTypeFacts from "./FunctionTypeFacts";
import type ITypeAssignmentPlaceShape from "../../../types/ITypeAssignmentPlaceShape";
import type IValueFacts from "../../../types/IValueFacts";
import type ITypeAssignmentPair from "../../../types/ITypeAssignmentPair";
import type IPlaceFacts from "../../../types/IPlaceFacts";
import type ICPointerPlace from "../../../types/ICPointerPlace";
import type IOperandType from "../../../types/IOperandType";
import type TTypeAssignmentValue from "../../../types/TTypeAssignmentValue";
import type TEnumValueKind from "../../../types/TEnumValueKind";
import type TExpression from "../../../types/syntax/TExpression";
import type IAnalysisContext from "../types/IAnalysisContext";
import type TTypeMatch from "../../../utils/types/TTypeMatch";

const UNRESOLVED: TEnumValueKind = { kind: "unresolved" };

/**
 * What `ValidTypeAssignment` and `ValidTypeCast` are given for a value and
 * its place (#1498): the value as `TTypeAssignmentValue`, and what 2.1 knows
 * of each side besides its type (`IValueFacts`, `IPlaceFacts`). Every rule
 * that asks either check builds its inputs here, so one value is never
 * described two ways.
 */
class TypeAssignmentInputs {
  /** What `ValidTypeAssignment` judges for `leaf`: its type, or why it has none */
  static value(
    leaf: TExpression,
    context: IAnalysisContext,
  ): TTypeAssignmentValue {
    const type = OperandTyper.typeOf(leaf, context);
    // An operation of header integer macros and integer literals is a
    // compile-time number, as the macro alone is (#2372)
    if (type !== null && TypeAssignmentInputs.isMacroOperation(leaf, context)) {
      return { kind: "constant", source: "integerMacro" };
    }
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
    const constant = TypeAssignmentInputs.constantOf(leaf, context);
    if (constant !== null) return { kind: "constant", source: constant };
    return TypeAssignmentInputs.namesHeaderMacro(leaf, context)
      ? { kind: "leftToC" }
      : { kind: "cnxUntyped" };
  }

  /**
   * Whether C types `leaf`, which cnx reads no type of: what it is, or what
   * its `-`, `~` or shift works on, is a value C types
   */
  private static readsHeaderValue(
    leaf: TExpression,
    context: IAnalysisContext,
  ): boolean {
    return OperandTyper.valueLeafExpressions(leaf).some((operand) =>
      TypeAssignmentInputs.isTypedByC(operand, context),
    );
  }

  /**
   * Whether a value is a header's, or is reached through a header's type cnx
   * does not read or through a subscript C reads: `data[i]` on a `CsiBytes
   * data` (#2497), and what a pointer an array or a header's struct holds
   * points to (#2498), a member of it included (#1609). Or through a C++
   * class, whose members cnx may not list: an inherited one, a member
   * template's result
   */
  private static isTypedByC(
    operand: TExpression,
    context: IAnalysisContext,
  ): boolean {
    if (OperandTyper.rootOfTarget(operand, context)?.kind === "foreign") {
      return true;
    }
    return OperandTyper.chainOf(operand, context).steps.some(
      (step) =>
        step.before?.unreadHeaderType === true ||
        step.before?.cppClass === true ||
        step.throughHeaderPointer === true ||
        (step.subscript !== null && OperandTyper.takesCSubscript(step.before)),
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
   * Whether `leaf` is an operation whose operands are header integer macros
   * and integer literals, at least one of them a macro: the typer types it
   * with no category, its macros untyped
   */
  private static isMacroOperation(
    leaf: TExpression,
    context: IAnalysisContext,
  ): boolean {
    const operands = OperandTyper.valueLeafExpressions(leaf);
    if (operands.length < 2) return false;
    let macro = false;
    for (const operand of operands) {
      if (
        TypeAssignmentInputs.constantOf(operand, context) === "integerMacro"
      ) {
        macro = true;
        continue;
      }
      const type = OperandTyper.typeOf(operand, context);
      if (type === null || !ValidTypeAssignment.isIntegerLiteral(type)) {
        return false;
      }
    }
    return macro;
  }

  /**
   * Which number `leaf` is that cnx gives no declared type: a chain whose
   * last step reads a length property, as the typer recorded it, or a
   * header's integer macro; null for none. The typer types a macro C
   * defines as a Boolean, as a bool
   */
  private static constantOf(
    leaf: TExpression,
    context: IAnalysisContext,
  ): "length" | "integerMacro" | null {
    if (OperandTyper.chainOf(leaf, context).steps.at(-1)?.property) {
      return "length";
    }
    if (leaf.kind !== "identifier") return null;
    const macro = context.program.headerMacro(context.sourceFile, leaf.name);
    return macro?.kind === "integer" && macro.isBoolean !== true
      ? "integerMacro"
      : null;
  }

  /**
   * What a type-assignment check is given for `leaf` landing in a place:
   * the value, and what 2.1 knows of it and of the place besides their types
   */
  static of(
    leaf: TExpression,
    place: IPlaceFacts,
    context: IAnalysisContext,
  ): { value: TTypeAssignmentValue; facts: ITypeAssignmentPair } {
    const value = TypeAssignmentInputs.value(leaf, context);
    // The value's facts first: the function types it can be are derived here
    // once, and the verdict beside them reads that answer rather than
    // deriving it a second time (#1498)
    const valueFacts = TypeAssignmentInputs.valueFacts(leaf, value, context);
    return {
      value,
      facts: {
        value: valueFacts,
        place,
        signature: TypeAssignmentInputs.signature(valueFacts, place, context),
      },
    };
  }

  /**
   * ADR-029: whether a function's type is the function type its place takes
   * (`FunctionTypeFacts`); null where the value or the place is no function
   */
  private static signature(
    value: IValueFacts,
    place: IPlaceFacts,
    context: IAnalysisContext,
  ): TTypeMatch | null {
    if (place.function === null) return null;
    return FunctionTypeFacts.matchOf(value.function, place.function, context);
  }

  /**
   * What 2.1 knows of a value besides its type: the struct it is, the C
   * pointer it holds, the number it is, whether it is a string, and the
   * function types it can be, each as the rule that owns it answers
   * (`StructConversion`, `NumberPointerConversion`, `FunctionTypeFacts`)
   */
  static valueFacts(
    leaf: TExpression,
    value: TTypeAssignmentValue,
    context: IAnalysisContext,
  ): IValueFacts {
    const typed = value.kind === "typed" ? value.type : null;
    const held = NumberPointerConversion.heldPointer(leaf, typed, context);
    return {
      struct: StructConversion.structOf(typed, context),
      pointer:
        held === null ? null : { text: held.text, declared: held.declared },
      numberName: NumberPointerConversion.numberName(leaf, typed, context),
      isString: OperandTyper.isStringValue(leaf, context),
      enumValue: TypeAssignmentInputs.enumValue(leaf, typed, context),
      nominalCallback: FunctionTypeFacts.isNominal(typed, context),
      function: FunctionTypeFacts.typesOf(leaf, typed, context),
    };
  }

  /**
   * What 2.1 knows of a place besides its type, as `valueFacts` says of a
   * value. A `string<N>` is a whole string's place only where the whole
   * string is written: a list element of a string array is E0866's
   * (ADR-035), and a write into a string's characters, `s[0, 2] <-`, is
   * E0928's (ADR-045). A write of part of the target -- a slice or a bit
   * range -- holds its element's type
   */
  static placeFacts(
    place: IOperandType,
    shape: ITypeAssignmentPlaceShape,
    context: IAnalysisContext,
  ): IPlaceFacts {
    return {
      struct: StructConversion.structOf(place, context),
      pointer: TypeAssignmentInputs.pointerPlace(place, context),
      // A window of an array lands one value of its element type, whatever
      // its size (ADR-007): a string there is E0914 at the element's type
      numberType: NumberPlace.typeNameOf(
        shape.writesPartOfTarget ? { ...place, dimensions: [] } : place,
      ),
      takesWholeString:
        place.stringCapacity !== null &&
        place.dimensions.length === 0 &&
        shape.wholeString,
      enumType:
        place.category === "enum" && place.dimensions.length === 0
          ? place.enumTypeName
          : null,
      wholeArray:
        place.dimensions.length > 0 && !shape.writesPartOfTarget
          ? shape.arrayPlace
          : null,
      function: FunctionTypeFacts.ofPlace(place, context),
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

  /** The C pointer a place of type `place` is: a handle or a header's pointer */
  private static pointerPlace(
    place: IOperandType,
    context: IAnalysisContext,
  ): ICPointerPlace | null {
    const pointer = NumberPointerConversion.pointerPlace(place, context);
    return pointer === null
      ? null
      : {
          text: pointer.text,
          landsAs: NumberPointerConversion.writtenAt(pointer.text),
          declared: pointer.declared,
          declaredKind: null,
        };
  }

  /**
   * The facts of a C function's pointer parameter, which C takes an
   * object's address for (ADR-046): `pointer` is its type as C spells it,
   * `landsAs` says how a value is passed for it, and `callee` is the
   * function that declares it
   */
  static pointerParameter(
    pointer: string,
    landsAs: string,
    callee: string,
  ): IPlaceFacts {
    return {
      struct: null,
      pointer: {
        text: pointer,
        landsAs,
        declared: callee,
        declaredKind: "function",
      },
      numberType: null,
      takesWholeString: false,
      enumType: null,
      wholeArray: null,
      function: null,
    };
  }
}

export default TypeAssignmentInputs;
