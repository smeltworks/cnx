import AnonymousStructName from "../../../utils/AnonymousStructName";
import CallParameter from "../../../utils/CallParameter";
import CPointerParameter from "../../../utils/CPointerParameter";
import ExpressionShape from "../../../utils/ExpressionShape";
import ForeignTypeFacts from "../../../utils/ForeignTypeFacts";
import FunctionPointerSpelling from "../../../utils/FunctionPointerSpelling";
import OperandTyper from "../../../utils/OperandTyper";
import PointerLevels from "../../../utils/PointerLevels";
import SubscriptWidth from "../../../utils/SubscriptWidth";
import TypedefChain from "../../../utils/TypedefChain";
import ESourceLanguage from "../../../utils/types/ESourceLanguage";
import type IChainStep from "../../../types/IChainStep";
import type IOperandType from "../../../types/IOperandType";
import type TExpression from "../../../types/syntax/TExpression";
import type TPostfixOpSyntax from "../../../types/syntax/TPostfixOpSyntax";
import type IAnalysisContext from "../types/IAnalysisContext";
import type ICDeclaredValue from "../types/ICDeclaredValue";
import HeaderVariable from "./HeaderVariable";

/**
 * What a header declares a value as, followed from the name it begins with
 * through each field, element and call: `held->data` is the `const uint8_t*`
 * its struct declares, and `ptr[0]` the `uint8_t` its pointer points to.
 *
 * The operand typer types no value behind a C pointer, a number among them,
 * so what it leaves untyped may be a pointer or none. This says which.
 */
class CDeclaredValue {
  /**
   * Null for a value no header declares a type of: an enum constant, a
   * function that is not called, a macro, and what lies behind a declaration
   * cnx does not read, such as a C++ template's
   */
  static of(
    value: TExpression,
    context: IAnalysisContext,
  ): ICDeclaredValue | null {
    const inner = ExpressionShape.unparenthesized(value);
    const head = ExpressionShape.headOf(inner);
    const steps = OperandTyper.chainOf(inner, context).steps;
    let declared =
      head.identifier === null && head.ops.length > 0
        ? CDeclaredValue.of(head.primary, context)
        : CDeclaredValue.named(inner, steps[0], context);
    head.ops.slice(head.opsConsumed).forEach((op, index) => {
      const step = steps[index];
      const next =
        op.kind === "call"
          ? CDeclaredValue.called(declared, step, context)
          : declared && CDeclaredValue.reached(declared, op, context);
      declared = next ?? CDeclaredValue.typed(step?.after ?? null, context);
    });
    return declared;
  }

  /**
   * What the name a value begins with is declared as: a header's variable, or
   * a cnx one, whose type may be a header's
   */
  private static named(
    value: TExpression,
    first: IChainStep | undefined,
    context: IAnalysisContext,
  ): ICDeclaredValue | null {
    const symbol = HeaderVariable.rootOf(value, context);
    if (symbol === undefined) {
      const typed =
        first === undefined
          ? OperandTyper.typeOf(value, context)
          : first.before;
      return CDeclaredValue.typed(typed, context);
    }
    if (symbol.kind !== "variable" || !symbol.type) return null;
    return CDeclaredValue.withTypedefs(
      symbol.type,
      symbol.isArray === true ? (symbol.arrayDimensions ?? [""]) : [],
      context,
    );
  }

  /** The C type of a value the operand typer has typed */
  private static typed(
    typed: IOperandType | null,
    context: IAnalysisContext,
  ): ICDeclaredValue | null {
    const type =
      typed?.typeName == null
        ? (typed?.cType ?? null)
        : CPointerParameter.valueType(typed, typed.typeName);
    return typed === null || type === null
      ? null
      : CDeclaredValue.withTypedefs(type, typed.dimensions, context);
  }

  /** A type with the dimensions its array typedefs add, `mac_t`'s 6 */
  private static withTypedefs(
    type: string,
    dimensions: ReadonlyArray<number | string>,
    context: IAnalysisContext,
  ): ICDeclaredValue {
    // A C++ reference is the object it names
    const spelled = type.trim().replace(/&&?$/, "").trimEnd();
    const [typedef] = TypedefChain.of(spelled, context.symbolTable);
    if (typedef === undefined || typedef.arrayDimensions.length === 0) {
      return { type: spelled, dimensions };
    }
    // `const mac_t` is six const bytes; of pointers, the elements are const,
    // and what they point to is as the typedef says
    const own = CDeclaredValue.isPointer(typedef.type, context)
      ? { isConst: false, isVolatile: false }
      : CDeclaredValue.qualifiersOf(spelled, context);
    return CDeclaredValue.withTypedefs(
      CDeclaredValue.qualified(typedef.type, {
        isConst: own.isConst || typedef.isConst,
        isVolatile: own.isVolatile,
      }),
      [...dimensions, ...typedef.arrayDimensions],
      context,
    );
  }

  /** A field or an element of a value; null where it declares none */
  private static reached(
    value: ICDeclaredValue,
    op: Exclude<TPostfixOpSyntax, { kind: "call" }>,
    context: IAnalysisContext,
  ): ICDeclaredValue | null {
    if (op.kind === "missing") return null;
    if (op.kind === "member") {
      return CDeclaredValue.field(value, op.name, context);
    }
    // `x[0, 8]` reads bits, or a slice
    if (SubscriptWidth.of(op.length, context) !== 1) return null;
    if (value.dimensions.length > 0) {
      return { type: value.type, dimensions: value.dimensions.slice(1) };
    }
    const pointee = CDeclaredValue.pointeeOf(value.type, context);
    return pointee === null
      ? null
      : CDeclaredValue.withTypedefs(pointee, [], context);
  }

  /**
   * A field of a struct, or of the struct a pointer points to. It is no less
   * read-only than the struct is, `few` of a `const box_t *` a `const
   * uint8_t[2]`; a pointer in it points to what its own type says.
   */
  private static field(
    value: ICDeclaredValue,
    name: string,
    context: IAnalysisContext,
  ): ICDeclaredValue | null {
    if (value.dimensions.length > 0) return null;
    const symbols = context.symbolTable;
    const struct = CDeclaredValue.pointeeOf(value.type, context) ?? value.type;
    const field = [
      struct,
      ...TypedefChain.of(struct, symbols).map((typedef) => typedef.type),
    ]
      .map((spelled) => CDeclaredValue.structName(spelled))
      .map((structName) => symbols.getStructFields(structName)?.get(name))
      .find((found) => found !== undefined);
    if (field === undefined) return null;
    const type = CDeclaredValue.isPointer(field.type, context)
      ? field.type
      : CDeclaredValue.qualified(
          field.type,
          CDeclaredValue.qualifiersOf(struct, context),
        );
    return CDeclaredValue.withTypedefs(
      type,
      field.arrayDimensions ?? [],
      context,
    );
  }

  /** What a call gives: of the header function it names, or through a pointer */
  private static called(
    value: ICDeclaredValue | null,
    step: IChainStep | undefined,
    context: IAnalysisContext,
  ): ICDeclaredValue | null {
    const callee = step?.callee ?? null;
    const results =
      callee === null
        ? CDeclaredValue.pointedResults(value, context)
        : CDeclaredValue.resultsOf(callee, context);
    const [first] = results;
    return first === undefined || results.some((type) => type !== first)
      ? null
      : CDeclaredValue.withTypedefs(first, [], context);
  }

  /**
   * What each header function of a name returns, a C++ overload set's all,
   * over the headers cnx read as C and as C++ together
   * (`CallParameter.headerFunctions`)
   */
  private static resultsOf(name: string, context: IAnalysisContext): string[] {
    return CallParameter.headerFunctions(
      name,
      context.symbolTable,
      context.program.cppMode(),
    ).map((symbol) =>
      symbol.sourceLanguage === ESourceLanguage.C
        ? (symbol.qualifiedType ?? symbol.type)
        : symbol.type,
    );
  }

  /** What the function a C function pointer points to returns */
  private static pointedResults(
    value: ICDeclaredValue | null,
    context: IAnalysisContext,
  ): string[] {
    if (value === null || value.dimensions.length > 0) return [];
    const pointer = ForeignTypeFacts.functionPointerSpelling(
      value.type,
      context.symbolTable,
    );
    const pointed =
      pointer === null ? null : FunctionPointerSpelling.of(pointer);
    return pointed === null ? [] : [pointed.result];
  }

  /**
   * What a pointer to an object points to, with the `const` a typedef of it
   * declares apart: `const box_t` for `typedef const box_t *box_ref`. Null
   * for a type that is no such pointer.
   */
  private static pointeeOf(
    type: string,
    context: IAnalysisContext,
  ): string | null {
    if (!CDeclaredValue.isPointer(type, context)) return null;
    const pointer = CPointerParameter.spellings(type, context.symbolTable).find(
      (spelling) => spelling.text.trim().endsWith("*"),
    );
    if (pointer === undefined) return null;
    const pointee = pointer.text.trim().slice(0, -1).trim();
    return CDeclaredValue.isPointer(pointee, context)
      ? pointee
      : CDeclaredValue.qualified(pointee, {
          isConst: pointer.namingTypedefConst,
          isVolatile: false,
        });
  }

  /** Whether C holds a value of the type as a pointer to an object */
  static isPointer(type: string, context: IAnalysisContext): boolean {
    const symbols = context.symbolTable;
    return (
      CPointerParameter.isPointer(type, symbols) &&
      !CPointerParameter.isFunctionPointer(type, symbols)
    );
  }

  /** The name a struct's fields are recorded under */
  private static structName(type: string): string {
    return (
      AnonymousStructName.of(type)?.name ??
      TypedefChain.unqualified(type).replace(/^(?:struct|union) /, "")
    );
  }

  /** The `const` and `volatile` of a type that is no pointer */
  private static qualifiersOf(
    type: string,
    context: IAnalysisContext,
  ): { readonly isConst: boolean; readonly isVolatile: boolean } {
    const chain = TypedefChain.of(type, context.symbolTable);
    const words = [type, ...chain.map((typedef) => typedef.type)].flatMap(
      (spelled) =>
        (AnonymousStructName.of(spelled)?.outside ?? spelled).split(/\s+/),
    );
    return {
      isConst: words.includes("const") || chain.some((link) => link.isConst),
      isVolatile: words.includes("volatile"),
    };
  }

  /** A type with qualifiers it does not write yet */
  private static qualified(
    type: string,
    of: { readonly isConst: boolean; readonly isVolatile: boolean },
  ): string {
    const words = (AnonymousStructName.of(type)?.outside ?? type).split(/\s+/);
    return PointerLevels.qualified(
      type,
      of.isConst && !words.includes("const"),
      of.isVolatile && !words.includes("volatile"),
    );
  }
}

export default CDeclaredValue;
