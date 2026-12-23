import type IFunctionSymbol from "../../../types/symbols/IFunctionSymbol";
import type ICFunctionSymbol from "../../../types/symbols/c/ICFunctionSymbol";
import type IFunctionTypeFacts from "../../../types/IFunctionTypeFacts";
import type IOperandType from "../../../types/IOperandType";
import type TExpression from "../../../types/syntax/TExpression";
import CallbackParameterShape from "../../../utils/CallbackParameterShape";
import CPointerParameter from "../../../utils/CPointerParameter";
import CStringArgument from "../../../utils/CStringArgument";
import CTypeIdentity from "../../../utils/CTypeIdentity";
import TypeResolver from "../../../utils/TypeResolver";
import TypedefParamParser from "../../../utils/TypedefParamParser";
import FunctionOperand from "../../../utils/FunctionOperand";
import FunctionPointerSpelling from "../../../utils/FunctionPointerSpelling";
import OperandTyper from "../../../utils/OperandTyper";
import ISR_TYPE_NAME from "../../../utils/constants/ISR_TYPE_NAME";
import invariant from "../../../utils/invariant";
import type IFunctionPointerSpelling from "../../../utils/types/IFunctionPointerSpelling";
import type TTypeMatch from "../../../utils/types/TTypeMatch";
import type IAnalysisContext from "../types/IAnalysisContext";
import CallbackSignature from "./CallbackSignature";
import CCallee from "./CCallee";
import FunctionReference from "./FunctionReference";
import IsrCallbackType from "./IsrCallbackType";

/**
 * The function types E0879 compares (ADR-029, ADR-040, #1498): a function's,
 * and the function type of the place it lands in. `ValidTypeAssignment`
 * decides a pair from their comparison, made here, since it reads the run's
 * headers.
 *
 * A cnx callback type is compared as it is declared: its return type and each
 * parameter's type, `mut` and array shape (`CallbackSignature`), which tell
 * apart what C does not (`string<8>`, `string<16>`), and the function type its
 * `_fp` typedef points to, as 2.2 writes it
 * (`CallbackParameterShape.functionType`). A C function's type is its
 * header's, and a C function pointer's is the function type it points to,
 * its typedefs followed.
 *
 * Two C function types are compared by C type identity under the run's own
 * header compiler (#1619, `CTypeIdentity.sameFunctionType`). `unsigned long
 * millis(void)` matches `u32 tickSource()` where the compiler makes
 * `uint32_t` an `unsigned long` (arm-none-eabi-gcc, avr-gcc), and does not
 * where it makes it an `unsigned int` (x86-64 gcc): two C types of one width
 * are still two types (C11 6.2.7), and a call through a pointer of the other
 * is undefined (C11 6.3.2.3p8).
 *
 * A header parameter cnx reads no type from -- a pointer to a function, a
 * function-pointer or array typedef, an inner array size that is not a
 * literal, a typedef the run never saw declared (a system header's `time_t`),
 * C's unprototyped `f()` -- is "unknown", never a mismatch.
 */
class FunctionTypeFacts {
  /** The function type a place of type `place` takes; null for a place of no function type */
  static ofPlace(
    place: IOperandType,
    context: IAnalysisContext,
  ): IFunctionTypeFacts | null {
    return FunctionOperand.isFunction(place)
      ? FunctionTypeFacts.ofType(place, context)
      : null;
  }

  /**
   * The function types `leaf`, typed `typed`, can be: one for a cnx function
   * or a value of a function type, one per overload for a C function, none
   * for a value that is no function. `TypeAssignmentInputs.valueFacts` asks
   * it once and stores it on the pair (#1498), so the verdict beside it and
   * E0879's message both read it instead of deriving it again
   */
  static typesOf(
    leaf: TExpression,
    typed: IOperandType | null,
    context: IAnalysisContext,
  ): IFunctionTypeFacts[] {
    if (typed === null || !FunctionOperand.isFunction(typed)) return [];
    // A C function's type is its header's; a value of a C function-pointer
    // type is typed by the pointer's own type
    const cFunctions = FunctionTypeFacts.foreignFunctions(leaf, context);
    if (cFunctions.length > 0) {
      return cFunctions.map((cFunction) => ({
        callbackType: null,
        cType: FunctionPointerSpelling.ofCFunction(cFunction),
        shapedByCTypedef: false,
      }));
    }
    return [FunctionTypeFacts.ofCnxValue(leaf, typed, context)];
  }

  /**
   * E0879's question of those types: whether one of them is the one `place`
   * takes; null for a value that is no function. A name a C++ run's overloads
   * share is each of them, and the place's type picks among them
   * ([over.over]): it matches where one does, and is a mismatch only where
   * every one is (#2776 review)
   */
  static matchOf(
    types: ReadonlyArray<IFunctionTypeFacts>,
    place: IFunctionTypeFacts,
    context: IAnalysisContext,
  ): TTypeMatch | null {
    if (types.length === 0) return null;
    const found = types.map((own) =>
      FunctionTypeFacts.compare(own, place, context),
    );
    if (found.includes("match")) return "match";
    return found.every((match) => match === "mismatch")
      ? "mismatch"
      : "unknown";
  }

  /** The function type of a value of cnx's: a cnx function, or a value of a function type */
  private static ofCnxValue(
    leaf: TExpression,
    typed: IOperandType,
    context: IAnalysisContext,
  ): IFunctionTypeFacts {
    const own = FunctionTypeFacts.ofType(typed, context);
    const named = FunctionReference.ofValue(
      leaf,
      OperandTyper.scopePathAt(leaf.span, context),
      context,
    );
    return named !== null &&
      context.program
        .callbackCompatibleFunctions()
        .has(FunctionReference.cNameOf(named))
      ? { ...own, shapedByCTypedef: true }
      : own;
  }

  /**
   * E0879's question: whether a function's type is the function type its
   * place takes. A definite mismatch anywhere wins; otherwise any part whose
   * type is not read is unknown
   */
  private static compare(
    value: IFunctionTypeFacts,
    place: IFunctionTypeFacts,
    context: IAnalysisContext,
  ): TTypeMatch {
    if (
      value.callbackType !== null &&
      place.callbackType !== null &&
      !CallbackSignature.matches(place.callbackType, value.callbackType)
    ) {
      return "mismatch";
    }
    if (value.cType === null || place.cType === null) return "unknown";
    if (place.callbackType === null && value.shapedByCTypedef) {
      // #1609: that premise has one exception -- a `cstring` parameter's C
      // type is its own, `const char*` whatever the typedef says (ADR-046),
      // so such a parameter IS compared, and any position where the typedef
      // does not take it as `const char*` is a mismatch.
      if (
        FunctionTypeFacts.cstringParameterIntoWritable(
          value,
          place,
          context,
        ) !== null
      )
        return "mismatch";
      // 2.2 writes its other parameters in its C typedef's shape, which 2.1
      // does not read (#2549), and its result as declared (ADR-046: a `cstring`
      // returns `const char*`)
      return CTypeIdentity.sameResult(place.cType, value.cType, context) ===
        "mismatch"
        ? "mismatch"
        : "unknown";
    }
    return CTypeIdentity.sameFunctionType(place.cType, value.cType, context);
  }

  /**
   * #1609 (ADR-046, the exception to the note above): the position where a
   * cnx function written in a C typedef's shape takes a `cstring` and the
   * typedef does not take it as `const char*` -- the pair E0879 names; null
   * when every such position accepts it. A cstring's C type is its own,
   * `mut` or not (#2311): 2.2 emits `const char*` there however the typedef
   * spells the parameter, so a writable `char *`, a `char**`, an `int *`,
   * an array, or a value parameter reaches the compiler with the emitted
   * body behind it and the transpiler exiting 0 (#1609: a segfault at
   * runtime, and two g++ errors in C++ mode).
   */
  static cstringParameterIntoWritable(
    value: IFunctionTypeFacts,
    place: IFunctionTypeFacts,
    context: IAnalysisContext,
  ): { name: string; written: string } | null {
    const definer = value.callbackType;
    if (definer === null || place.cType === null) return null;
    // The typedef's parameters as C tells function types apart (#2774): a
    // name dropped, a parameter's own qualifiers dropped, an array the
    // pointer C adjusts it to, typedefs left for CStringArgument to follow.
    const written = TypedefParamParser.parameterTypes(place.cType.parameters);
    for (let at = 0; at < definer.parameters.length; at++) {
      const parameter = definer.parameters[at];
      if (TypeResolver.getTypeName(parameter.type) !== "cstring") continue;
      const spelled = written[at];
      if (
        spelled !== undefined &&
        !CStringArgument.constCharPointer(spelled.type ?? spelled.key, context)
      ) {
        return { name: parameter.name, written: spelled.type ?? spelled.key };
      }
    }
    return null;
  }

  /**
   * ADR-029 §2: whether a value is of a callback type a struct's field has,
   * in any file of the program; false for a value of any other type
   */
  static isNominal(
    typed: IOperandType | null,
    context: IAnalysisContext,
  ): boolean {
    return (
      typed !== null &&
      typed.callbackTypeName !== null &&
      FunctionOperand.isFunction(typed) &&
      context.program.nominalCallbackTypes().has(typed.callbackTypeName)
    );
  }

  /**
   * A function type as a type says it: a cnx callback type's, ADR-040's
   * `ISR`, or the function type a C function-pointer type points to
   */
  private static ofType(
    type: IOperandType,
    context: IAnalysisContext,
  ): IFunctionTypeFacts {
    const callback = FunctionTypeFacts.callbackTypeOf(type, context);
    if (callback !== null) {
      return {
        callbackType: callback,
        cType: FunctionTypeFacts.functionType(callback, context),
        shapedByCTypedef: false,
      };
    }
    // A C function-pointer type is named by its C spelling
    // (`ForeignTypeFacts.cFunctionPointerValue`)
    invariant(type.typeName !== null, "a C function-pointer type is named");
    return {
      callbackType: null,
      cType: CPointerParameter.functionPointedTo(
        type.typeName,
        context.symbolTable,
      ),
      shapedByCTypedef: false,
    };
  }

  /** The cnx callback type a type is, `ISR` included; null for a C one */
  private static callbackTypeOf(
    type: IOperandType,
    context: IAnalysisContext,
  ): IFunctionSymbol | null {
    if (type.callbackTypeName !== null) {
      // 1.4 settled the callback type as the function defining it (#1984)
      const definer = context.program.symbolByCName(type.callbackTypeName);
      invariant(
        definer?.kind === "function",
        `1.4 settled callback type '${type.callbackTypeName}' as the function defining it`,
      );
      return definer;
    }
    return type.typeName === ISR_TYPE_NAME
      ? IsrCallbackType.of(context.sourceFile)
      : null;
  }

  /**
   * The C functions a value names: a bare name, or `global.name`, that binds
   * to nothing of cnx's own and that a C header declares, read as a call
   * reads them (`CCallee.cFunctionsOf`); none for any other value
   */
  private static foreignFunctions(
    value: TExpression,
    context: IAnalysisContext,
  ): ICFunctionSymbol[] {
    const named = FunctionTypeFacts.namedValue(value);
    if (named === null) return [];
    const binding = context.program.bindValue(
      context.sourceFile,
      named.root,
      named.name,
      value.span,
    );
    return binding?.kind === "foreign"
      ? CCallee.cFunctionsOf(named.name, context)
      : [];
  }

  /**
   * Whether `value` names a function, a cnx one or a C one, rather than
   * being a value of a function type: an E0879 says which it holds
   */
  static namesFunction(value: TExpression, context: IAnalysisContext): boolean {
    return (
      FunctionTypeFacts.foreignFunctions(value, context).length > 0 ||
      FunctionReference.ofValue(
        value,
        OperandTyper.scopePathAt(value.span, context),
        context,
      ) !== null
    );
  }

  /** The function type a cnx callback type's `_fp` typedef points to */
  private static functionType(
    symbol: IFunctionSymbol,
    context: IAnalysisContext,
  ): IFunctionPointerSpelling {
    return CallbackParameterShape.functionType(
      symbol,
      {
        program: context.program,
        symbols: context.symbols,
        symbolTable: context.symbolTable,
      },
      context.program.cppMode(),
    );
  }

  private static namedValue(
    value: TExpression,
  ): { root: "global" | null; name: string } | null {
    if (value.kind === "identifier") return { root: null, name: value.name };
    if (
      value.kind === "postfix" &&
      value.primary.kind === "root" &&
      value.primary.root === "global" &&
      value.ops.length === 1 &&
      value.ops[0].kind === "member"
    ) {
      return { root: "global", name: value.ops[0].name };
    }
    return null;
  }
}

export default FunctionTypeFacts;
