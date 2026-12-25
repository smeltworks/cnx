import type IFunctionSymbol from "../../../types/symbols/IFunctionSymbol";
import type ICFunctionSymbol from "../../../types/symbols/c/ICFunctionSymbol";
import type IFunctionTypeFacts from "../../../types/IFunctionTypeFacts";
import type IOperandType from "../../../types/IOperandType";
import type TExpression from "../../../types/syntax/TExpression";
import CallbackParameterShape from "../../../utils/CallbackParameterShape";
import CPointerParameter from "../../../utils/CPointerParameter";
import CTypeIdentity from "../../../utils/CTypeIdentity";
import ParameterByValue from "../../../utils/ParameterByValue";
import ReturnBuffer from "../../../utils/ReturnBuffer";
import TypedefParamParser from "../../../utils/TypedefParamParser";
import FunctionOperand from "../../../utils/FunctionOperand";
import FunctionPointerSpelling from "../../../utils/FunctionPointerSpelling";
import OperandTyper from "../../../utils/OperandTyper";
import ISR_TYPE_NAME from "../../../utils/constants/ISR_TYPE_NAME";
import invariant from "../../../utils/invariant";
import type IFunctionPointerSpelling from "../../../utils/types/IFunctionPointerSpelling";
import type IFunctionTypePart from "../../../utils/types/IFunctionTypePart";
import type TTypeMatch from "../../../utils/types/TTypeMatch";
import type IAnalysisContext from "../types/IAnalysisContext";
import type ICStringParameterMismatch from "../types/ICStringParameterMismatch";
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
      // 2.2 writes its parameters in its C typedef's shape, which 2.1 does not
      // read (#2549). Its result and each `cstring` it takes are written as
      // declared (ADR-046), so those are compared.
      return CTypeIdentity.sameResult(place.cType, value.cType, context) ===
        "mismatch" ||
        FunctionTypeFacts.cstringParameterMismatch(value, place, context) !==
          null
        ? "mismatch"
        : "unknown";
    }
    return CTypeIdentity.sameFunctionType(place.cType, value.cType, context);
  }

  /**
   * ADR-046, #1609: the first `cstring` a cnx function takes, or array of
   * them, whose C type is certainly not the one a C function pointer takes
   * there. It is written as declared whatever C typedef the function is wired
   * to, so a `char *`, a `char **` or a value there reached the C compiler,
   * and the program crashed where that only warned.
   *
   * Null where the run cannot read the type the pointer takes, and for the
   * place of a cnx callback type, whose parameters are compared as declared
   * (`CallbackSignature`).
   */
  static cstringParameterMismatch(
    value: IFunctionTypeFacts,
    place: IFunctionTypeFacts,
    context: IAnalysisContext,
  ): ICStringParameterMismatch | null {
    const definer = value.callbackType;
    if (
      definer === null ||
      value.cType === null ||
      place.cType === null ||
      place.callbackType !== null
    ) {
      return null;
    }
    const owns = TypedefParamParser.parameterTypes(value.cType.parameters);
    const takes = TypedefParamParser.parameterTypes(place.cType.parameters);
    for (const [index, parameter] of definer.parameters.entries()) {
      if (!ParameterByValue.keepsDeclaredCType(parameter)) continue;
      const at = ReturnBuffer.cParameterIndex(definer.returnType, index);
      const own = owns[at];
      const taken = takes[at];
      // A pointer that takes fewer parameters differs in their count (#2549)
      if (taken === undefined) continue;
      if (
        FunctionTypeFacts.takesFunction(taken, context) ||
        CTypeIdentity.samePart(own, taken, context) === "mismatch"
      ) {
        return {
          name: parameter.name,
          isArray: parameter.isArray,
          own: TypedefParamParser.spelled(own),
          taken: TypedefParamParser.spelled(taken),
        };
      }
    }
    return null;
  }

  /** Whether a parameter is a pointer to a function, its typedefs followed */
  private static takesFunction(
    parameter: IFunctionTypePart,
    context: IAnalysisContext,
  ): boolean {
    return (
      parameter.isFunctionPointer ||
      CPointerParameter.isFunctionPointer(parameter.key, context.symbolTable)
    );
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
