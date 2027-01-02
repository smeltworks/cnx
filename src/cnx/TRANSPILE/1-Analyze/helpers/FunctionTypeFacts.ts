import type IFunctionSymbol from "../../../types/symbols/IFunctionSymbol";
import type ICFunctionSymbol from "../../../types/symbols/c/ICFunctionSymbol";
import type ICppFunctionSymbol from "../../../types/symbols/cpp/ICppFunctionSymbol";
import type IFunctionTypeFacts from "../../../types/IFunctionTypeFacts";
import type IOperandType from "../../../types/IOperandType";
import type TExpression from "../../../types/syntax/TExpression";
import CallbackMutMatch from "../../../utils/CallbackMutMatch";
import CallbackParameterShape from "../../../utils/CallbackParameterShape";
import CallParameter from "../../../utils/CallParameter";
import CPointerParameter from "../../../utils/CPointerParameter";
import CTypeIdentity from "../../../utils/CTypeIdentity";
import ParameterByValue from "../../../utils/ParameterByValue";
import ReturnBuffer from "../../../utils/ReturnBuffer";
import TypedefParamParser from "../../../utils/TypedefParamParser";
import FunctionOperand from "../../../utils/FunctionOperand";
import FunctionPointerSpelling from "../../../utils/FunctionPointerSpelling";
import ISR_TYPE_NAME from "../../../utils/constants/ISR_TYPE_NAME";
import ESourceLanguage from "../../../utils/types/ESourceLanguage";
import invariant from "../../../utils/invariant";
import type IFunctionPointerSpelling from "../../../utils/types/IFunctionPointerSpelling";
import type IFunctionTypePart from "../../../utils/types/IFunctionTypePart";
import type TTypeMatch from "../../../utils/types/TTypeMatch";
import type TFunctionMatch from "../../../types/TFunctionMatch";
import type IAnalysisContext from "../types/IAnalysisContext";
import type TOverloadPick from "../types/TOverloadPick";
import type ICStringParameterMismatch from "../types/ICStringParameterMismatch";
import CallbackSignature from "./CallbackSignature";
import FunctionForwarding from "./FunctionForwarding";
import FunctionReference from "./FunctionReference";
import IsrCallbackType from "./IsrCallbackType";

/** Each answer with no function written between the two */
const NOT_FORWARDED: Readonly<Record<TTypeMatch, TFunctionMatch>> = {
  match: { signature: "match", forwarding: null },
  mismatch: { signature: "mismatch", forwarding: null },
  unknown: { signature: "unknown", forwarding: null },
};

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
 * header compiler (#1619, `CTypeIdentity.comparedFunctionTypes`). `unsigned
 * long millis(void)` is of `u32 tickSource()`'s C type where the compiler
 * makes `uint32_t` an `unsigned long` (arm-none-eabi-gcc, avr-gcc). Where it
 * makes it an `unsigned int` of the same 32 bits (xtensa gcc), the two are
 * one type in cnx and two in C (C11 6.2.7), and a call through a pointer of
 * the other is undefined (C11 6.3.2.3p8): the function is of the place's
 * type, and cnx writes a function of the place's C type to call it
 * (`FunctionForwarding`). Where `unsigned long` is 64 bits (x86-64 gcc) it
 * is another number, and E0879.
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
    // A header's function is typed by its header, and a value of a C
    // function-pointer type by the pointer's own type
    const declared = FunctionTypeFacts.headerFunctions(leaf, context);
    if (declared.length === 0) {
      return [FunctionTypeFacts.ofCnxValue(leaf, typed, context)];
    }
    const types = declared.map((one) =>
      one.sourceLanguage === ESourceLanguage.C
        ? {
            callbackType: null,
            cType: FunctionPointerSpelling.ofCFunction(one),
            calledAs: one.name,
          }
        : // 2.1 reads no function type from a header it read as C++: such
          // a function is one of the name's, of a type not read
          FunctionTypeFacts.ofCnxValue(leaf, typed, context),
    );
    // A name a C++ run's overloads share names no one function to call
    return FunctionTypeFacts.isOverloadSet(types)
      ? types.map((each) => ({ ...each, calledAs: null }))
      : types;
  }

  /**
   * Whether a value's function types are those of a name a C++ run's
   * overloads share: more than one function, which only a type picks among
   * ([over.over]). A value that names one function, or holds one, is one
   */
  static isOverloadSet(types: ReadonlyArray<IFunctionTypeFacts>): boolean {
    return types.length > 1;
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
  ): TFunctionMatch {
    if (types.length === 0) return { signature: null, forwarding: null };
    const found = types.map((own) =>
      FunctionTypeFacts.compare(own, place, context),
    );
    // One function is its own answer, and only one is ever forwarded
    if (!FunctionTypeFacts.isOverloadSet(types)) return found[0];
    const matches = found.map((each) => each.signature);
    if (matches.includes("match")) return NOT_FORWARDED.match;
    return matches.every((match) => match === "mismatch")
      ? NOT_FORWARDED.mismatch
      : NOT_FORWARDED.unknown;
  }

  /**
   * How a function of types `types` is written where C++ picks no overload
   * by the place it stands in, an operand of `==` or `!=` or an arm of `?:`
   * ([over.over]), beside `place`, the function type that stands for one
   * there: the arm a comparison judges by, or the place a ternary lands in;
   * null for a place of no function type 2.1 reads. A name a C++ run's
   * overloads share is cast to a pointer to that type, which picks the
   * function, and is picked by nothing where 2.1 reads no C function type
   * there. A comparison and a landing both ask here, so one name beside one
   * type is never cast at one and left bare at the other
   */
  static pickOf(
    types: ReadonlyArray<IFunctionTypeFacts>,
    place: IFunctionTypeFacts | null,
  ): TOverloadPick {
    if (!FunctionTypeFacts.isOverloadSet(types)) return { kind: "asItIs" };
    const picking = place?.cType ?? null;
    return picking === null
      ? { kind: "unpicked" }
      : { kind: "cast", to: FunctionPointerSpelling.pointerTo(picking) };
  }

  /** The function type of a value of cnx's: a cnx function, or a value of a function type */
  private static ofCnxValue(
    leaf: TExpression,
    typed: IOperandType,
    context: IAnalysisContext,
  ): IFunctionTypeFacts {
    const typedAs = FunctionTypeFacts.ofType(typed, context);
    const named = FunctionReference.ofValue(leaf, context);
    if (named === null) return typedAs;
    const calledAs = FunctionReference.cNameOf(named);
    const own = { ...typedAs, calledAs };
    const wiring = context.program.callbackCompatibleFunctions().get(calledAs);
    if (wiring === undefined) return own;
    const defersToMutRule = named.parameters.some((parameter, index) =>
      CallbackMutMatch.contradicts(
        parameter.isConst,
        wiring.takes[index],
        context,
      ),
    );
    return {
      ...own,
      cType: wiring.signature,
      ...(defersToMutRule && { defersToMutRule: true }),
    };
  }

  /**
   * E0879's question: whether a function's type is the function type its
   * place takes. A definite mismatch anywhere wins; otherwise any part whose
   * type is not read is unknown. Two C function types that only the spelling
   * of a number tells apart are one where cnx writes a function between
   * them (`FunctionForwarding`)
   */
  private static compare(
    value: IFunctionTypeFacts,
    place: IFunctionTypeFacts,
    context: IAnalysisContext,
  ): TFunctionMatch {
    if (
      value.callbackType !== null &&
      place.callbackType !== null &&
      !CallbackSignature.matches(place.callbackType, value.callbackType)
    ) {
      return NOT_FORWARDED.mismatch;
    }
    if (value.cType === null || place.cType === null) {
      return NOT_FORWARDED.unknown;
    }
    if (place.callbackType === null && value.defersToMutRule === true) {
      return NOT_FORWARDED.unknown;
    }
    if (
      place.callbackType === null &&
      FunctionTypeFacts.cstringParameterMismatch(value, place, context) !== null
    ) {
      return NOT_FORWARDED.mismatch;
    }
    return FunctionForwarding.judge(
      value.cType,
      value.calledAs,
      place.cType,
      context,
    );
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

  /** Whether a parameter takes a function, its typedefs followed */
  private static takesFunction(
    parameter: IFunctionTypePart,
    context: IAnalysisContext,
  ): boolean {
    return (
      parameter.isFunctionPointer ||
      CPointerParameter.takesFunction(parameter.key, context.symbolTable)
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
        calledAs: null,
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
      calledAs: null,
    };
  }

  /** The cnx callback type a type is, `ISR` included; null for a C one */
  static callbackTypeOf(
    type: IOperandType,
    context: IAnalysisContext,
  ): IFunctionSymbol | null {
    const callback = FunctionReference.ofCallbackType(type, context);
    if (callback !== null) return callback;
    return type.typeName === ISR_TYPE_NAME
      ? IsrCallbackType.of(context.sourceFile)
      : null;
  }

  /**
   * The functions a value names that the headers declare: a bare name, or
   * `global.name`, that binds to nothing of cnx's own, as a call counts its
   * functions (`CallParameter.headerFunctions`), the ones cnx read as C and
   * as C++ together; none for any other value. A variable that points to a
   * function is a value, and one name is never both
   */
  private static headerFunctions(
    value: TExpression,
    context: IAnalysisContext,
  ): Array<ICFunctionSymbol | ICppFunctionSymbol> {
    const name = FunctionTypeFacts.foreignName(value, context);
    return name === null
      ? []
      : CallParameter.headerFunctions(
          name,
          context.symbolTable,
          context.program.cppMode(),
        );
  }

  /**
   * The name a value is where it binds to nothing of cnx's own: a bare
   * name, or `global.name`, that a header declares; null for any other value
   */
  private static foreignName(
    value: TExpression,
    context: IAnalysisContext,
  ): string | null {
    const named = FunctionTypeFacts.namedValue(value);
    if (named === null) return null;
    const binding = context.program.bindValue(
      context.sourceFile,
      named.root,
      named.name,
      value.span,
    );
    return binding?.kind === "foreign" ? named.name : null;
  }

  /**
   * Whether `value` names a function, a cnx one or a C one, rather than
   * being a value of a function type: an E0879 says which it holds
   */
  static namesFunction(value: TExpression, context: IAnalysisContext): boolean {
    return (
      FunctionTypeFacts.headerFunctions(value, context).some(
        (one) => one.sourceLanguage === ESourceLanguage.C,
      ) || FunctionReference.ofValue(value, context) !== null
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
