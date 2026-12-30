import CallReach from "./CallReach";
import CPointerParameter from "./CPointerParameter";
import CTypeIdentity from "./CTypeIdentity";
import CStringArgument from "./CStringArgument";
import ExpressionShape from "./ExpressionShape";
import OperandTyper from "./OperandTyper";
import PointerLevels from "./PointerLevels";
import TypeResolver from "./TypeResolver";
import ESourceLanguage from "./types/ESourceLanguage";
import type ICTypeContext from "./types/ICTypeContext";
import type ICTypeNames from "./types/ICTypeNames";
import type IParameterDestination from "./types/IParameterDestination";
import type IChainStep from "../types/IChainStep";
import type IFunctionSignature from "../types/IFunctionSignature";
import type IResolvedSymbols from "../types/IResolvedSymbols";
import type ITypingContext from "../types/ITypingContext";
import type IParameterInfo from "../types/symbols/IParameterInfo";
import type ICFunctionSymbol from "../types/symbols/c/ICFunctionSymbol";
import type ICppFunctionSymbol from "../types/symbols/cpp/ICppFunctionSymbol";
import type ICParameterInfo from "../types/symbols/c/ICParameterInfo";
import type ICppParameterInfo from "../types/symbols/cpp/ICppParameterInfo";
import type TExpression from "../types/syntax/TExpression";
import type IFunctionPointerSpelling from "./types/IFunctionPointerSpelling";

/** A parameter as the declaration of a cnx, a C or a C++ callee records it */
type TDeclaredParameter = IParameterInfo | ICParameterInfo | ICppParameterInfo;

/**
 * The parameter a call passes an argument to, as its callee declares it:
 * read by 2.1's rules and by 2.2's plan of how the argument is written, so
 * the two read one answer (#2602).
 */
class CallParameter {
  /** The step of `call`'s chain that is its operation `op` */
  static stepAt(
    call: TExpression,
    op: number,
    typing: ITypingContext,
  ): IChainStep | null {
    const head = ExpressionShape.headOf(call);
    return (
      OperandTyper.chainOf(call, typing).steps[op - head.opsConsumed] ?? null
    );
  }

  /**
   * The parameter `index` of the function the C name `funcName` declares, of
   * the declaration a call with `argumentCount` arguments reaches; a cnx
   * function's every declaration
   */
  static declared(
    funcName: string,
    index: number,
    symbolTable: IResolvedSymbols,
    argumentCount: number,
    cppMode: boolean,
  ): IFunctionSignature["parameters"][0] | undefined {
    const p = CallReach.shapedFor(
      CallParameter.reached(funcName, symbolTable, argumentCount, cppMode),
      index,
    );
    return p === undefined ? undefined : CallParameter.signatureOf(p);
  }

  /**
   * A parameter (`ofOne`) as a destination a value converts into (ADR-024),
   * taking a value. None for a reference, which binds the object itself, whose
   * type must be the parameter's (#1764). An array parameter takes a whole
   * array of its shape, as a cnx function's does (ADR-035): C passes its
   * first element's address, and the callee reads it with that shape
   * (#1498 review: a `u8` and a `u32[8]` passed for `uint8_t data[8]` were
   * accepted, and gcc rejected both)
   */
  static destination(
    p: TDeclaredParameter,
    names: ICTypeNames,
  ): IParameterDestination | undefined {
    // #1498: a function-pointer parameter's `type` is what its function
    // returns (`int32_t (*transform)(int32_t)` is `int32_t`), not its own;
    // its place is `functionPointedTo`'s
    if (
      ("isReference" in p && p.isReference === true) ||
      CallParameter.takesFunction(p)
    ) {
      return undefined;
    }
    if (!CallParameter.takesWholeArray(p, names)) {
      return {
        baseType: CallParameter.signatureOf(CallParameter.asPassed(p)).baseType,
        dimensions: [],
      };
    }
    // A declarator 1.2 reads no size of, `(**rows)[4]`: no whole array is
    // counted against it
    if (p.arrayDimensions === undefined) return undefined;
    const paramType = p.type;
    return {
      // An element's own `const` is the read-only spelling's (#2205)
      baseType:
        typeof paramType === "string"
          ? CPointerParameter.elementValueType({ ...p, type: paramType })
          : CallParameter.signatureOf(p).baseType,
      dimensions: p.arrayDimensions,
      ...("arrayTypedef" in p &&
        p.arrayTypedef !== undefined && { arrayTypedef: p.arrayTypedef }),
    };
  }

  /**
   * Whether an integer literal that fits an `int`, given for argument `index`
   * of a call that reaches a C++ overload set, is written plain: one overload
   * takes an `int` there, and none the `unsigned int` that the suffix for
   * another's parameter makes it. `begin(5U)` fits neither `begin(uint8_t)`
   * nor `begin(int)` exactly, so C++ rejects it as ambiguous.
   */
  static takesPlainLiteral(
    funcName: string,
    index: number,
    names: ICTypeContext & { readonly symbolTable: IResolvedSymbols },
    argumentCount: number,
  ): boolean {
    const reached = CallParameter.reached(
      funcName,
      names.symbolTable,
      argumentCount,
      names.program.cppMode(),
    );
    if (reached.length < 2) return false;
    const takes = (cType: string): boolean =>
      reached.some((parameters) => {
        const type = parameters[index]?.type;
        return (
          typeof type === "string" &&
          CTypeIdentity.same(
            CTypeIdentity.parse(type, false, false),
            CTypeIdentity.parse(cType, false, false),
            names,
          ) === "match"
        );
      });
    return takes("int") && !takes("unsigned int");
  }

  /**
   * Whether a parameter takes a whole array of its shape (ADR-035): an array
   * parameter, but one of `char`, which C reads text through. That one is
   * the `char*` C passes it as (C11 6.7.6.3p7), which ADR-045 passes a
   * string to as it does a `const char*`: `CStringArgument`'s one answer
   */
  static takesWholeArray(
    parameter: {
      readonly type: unknown;
      readonly isArray?: boolean;
      readonly arrayDimensions?: ReadonlyArray<number | string>;
    },
    names: ICTypeNames,
  ): boolean {
    if (parameter.isArray !== true) return false;
    const type = parameter.type;
    return (
      typeof type !== "string" ||
      !CStringArgument.isBuiltFor(
        { type, isArray: true, arrayDimensions: parameter.arrayDimensions },
        names,
      )
    );
  }

  /**
   * The bytes C reads through a `char` array parameter that takes no whole
   * array (`takesWholeArray`): `const char name[16]` reads 16, and gcc
   * rejects a call that passes fewer (-Wstringop-overread,
   * -Wstringop-overflow). Null for any other parameter, and for a size cnx
   * does not fold
   */
  static charsRead(
    parameter: {
      readonly type: unknown;
      readonly isArray?: boolean;
      readonly arrayDimensions?: ReadonlyArray<number | string>;
    },
    names: ICTypeNames,
  ): number | null {
    if (
      parameter.isArray !== true ||
      CallParameter.takesWholeArray(parameter, names)
    ) {
      return null;
    }
    const size = parameter.arrayDimensions?.[0];
    return typeof size === "number" ? size : null;
  }

  /** How a message names a parameter that takes a pointer to a function */
  static readonly FUNCTION_POINTER_TEXT = "function pointer";

  /**
   * #1498: whether a parameter takes a pointer to a function, a C or C++
   * one such as `int32_t (*transform)(int32_t)`
   */
  static takesFunction(p: TDeclaredParameter): boolean {
    return "isFunctionPointer" in p && p.isFunctionPointer === true;
  }

  /**
   * #1498: the function type a parameter that `takesFunction` points to, as
   * its header declares it: `int32_t (int32_t)` of `int32_t
   * (*transform)(int32_t)`. Null where its header does not say
   */
  static functionPointedTo(
    p: TDeclaredParameter,
  ): IFunctionPointerSpelling | null {
    if (
      typeof p.type !== "string" ||
      !("functionParameters" in p) ||
      p.functionParameters === undefined
    ) {
      return null;
    }
    // 1.3 keeps leading qualifiers apart: the result's, `const char*`
    return {
      result: PointerLevels.qualified(p.type, p.isConst, p.isVolatile === true),
      parameters: p.functionParameters,
    };
  }

  /**
   * The parameter argument `index` of a call of `funcName` has to take: the
   * one function's the call reaches, or the one every function it reaches
   * declares alike (`CallReach.agreedAt`). None where they differ, an
   * overload set's parameter that C++ picks from the argument
   */
  static ofOne(
    funcName: string,
    index: number,
    symbolTable: IResolvedSymbols,
    argumentCount: number,
    cppMode: boolean,
  ): TDeclaredParameter | undefined {
    const reached = CallParameter.reached(
      funcName,
      symbolTable,
      argumentCount,
      cppMode,
    );
    return CallReach.agreedAt(reached, index);
  }

  /**
   * Whether argument `index` of a call of `funcName` with `argumentCount`
   * arguments has no parameter type to take (ADR-024 "Positions without a
   * destination"): the call reaches more than one function, an overload set,
   * and they differ in that parameter, so C++ picks it from the argument.
   * The one answer `ofOne` gives
   */
  static reachesOverloadSet(
    funcName: string,
    index: number,
    symbolTable: IResolvedSymbols,
    argumentCount: number,
    cppMode: boolean,
  ): boolean {
    const reached = CallParameter.reached(
      funcName,
      symbolTable,
      argumentCount,
      cppMode,
    );
    return (
      reached.length > 1 && CallReach.agreedAt(reached, index) === undefined
    );
  }

  /**
   * The parameter list of each function `funcName` names that a call with
   * `argumentCount` arguments reaches; a cnx function's every declaration,
   * and the functions the asking file's own headers declare (#2768), a
   * function declared more than once counted once
   * (`CallReach.headerOverloads`, #2780)
   */
  private static reached(
    funcName: string,
    symbolTable: IResolvedSymbols,
    argumentCount: number,
    cppMode: boolean,
  ): ReadonlyArray<ReadonlyArray<TDeclaredParameter>> {
    const declared = symbolTable.getOverloadsReadByCName(funcName);
    const ofCnx = declared.flatMap((sym) =>
      sym.kind === "function" && sym.sourceLanguage === ESourceLanguage.Cnx
        ? [sym.parameters]
        : [],
    );
    const ofHeaders = CallReach.headerOverloads(
      declared.filter(
        (sym): sym is ICFunctionSymbol =>
          sym.kind === "function" && sym.sourceLanguage === ESourceLanguage.C,
      ),
      declared.filter(
        (sym): sym is ICppFunctionSymbol =>
          sym.kind === "function" && sym.sourceLanguage === ESourceLanguage.Cpp,
      ),
      cppMode,
    ).flatMap((sym) => {
      const parameters = sym.parameters ?? [];
      return CallReach.takes(parameters, sym.isVariadic === true, argumentCount)
        ? [parameters]
        : [];
    });
    return [...ofCnx, ...ofHeaders];
  }

  /** An array parameter's sizes, for its signature */
  private static dimensionsOf(
    p: TDeclaredParameter,
  ): Pick<IFunctionSignature["parameters"][0], "arrayDimensions"> {
    return p.arrayDimensions === undefined
      ? {}
      : { arrayDimensions: p.arrayDimensions };
  }

  /**
   * A parameter as C passes it: an array is a pointer to its element. Where
   * cnx takes no whole array for one (`takesWholeArray`), this is the
   * parameter a value lands in, for `destination` and for E0969's pointer
   * check alike (#2776 review)
   */
  static asPassed<TParameter extends TDeclaredParameter>(
    p: TParameter,
  ): TParameter {
    const type = p.type;
    return p.isArray && typeof type === "string"
      ? CallReach.elementPointer(p, type)
      : p;
  }

  /** A parameter as a signature records it, a C one's typedefs read */
  static signatureOf(
    p: TDeclaredParameter,
  ): IFunctionSignature["parameters"][0] {
    // A cnx symbol's type is a TType; a C or C++ one's is its spelling
    const paramType = p.type;
    if (typeof paramType !== "string") {
      return {
        name: p.name,
        baseType: TypeResolver.getTypeName(paramType),
        isConst: p.isConst,
        isArray: p.isArray,
        ...CallParameter.dimensionsOf(p),
      };
    }
    // #2541: a C or C++ parameter as 2.1 judges it, a typedef of a pointer
    // the pointer it names
    const read = CPointerParameter.asRead({
      type: paramType,
      isConst: p.isConst,
      ...("spelledPointer" in p && { spelledPointer: p.spelledPointer }),
    });
    return {
      name: p.name,
      baseType: read.type,
      isConst: read.isConst,
      isArray: p.isArray,
      ...CallParameter.dimensionsOf(p),
    };
  }
}

export default CallParameter;
