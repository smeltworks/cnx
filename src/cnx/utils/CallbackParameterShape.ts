import type ICallbackTypeInfo from "../types/ICallbackTypeInfo";
import type ICallbackTypedefParameter from "../types/ICallbackTypedefParameter";
import type IFunctionSymbol from "../types/symbols/IFunctionSymbol";
import CallbackTypedefFormatter from "./CallbackTypedefFormatter";
import ForeignTypeFacts from "./ForeignTypeFacts";
import DeclaredTypeFacts from "./DeclaredTypeFacts";
import type IByValueFacts from "./types/IByValueFacts";
import cTypeName from "./cTypeName";
import invariant from "./invariant";
import ParameterByValue from "./ParameterByValue";
import type ICallbackShapeFacts from "./types/ICallbackShapeFacts";
import type IFunctionPointerSpelling from "./types/IFunctionPointerSpelling";
import type ICallbackWiring from "../types/ICallbackWiring";
import ParameterConst from "./ParameterConst";
import ReturnBuffer from "./ReturnBuffer";
import TypeCheckUtils from "./TypeCheckUtils";
import SymbolTypeResolver from "./TypeResolver";
import SettledCallback from "./SettledCallback";

/**
 * ADR-029 + ADR-006: what a cnx function's `_fp` typedef says -- its return
 * type and what each parameter MEANS, its rendered type and its pointer
 * semantics. 2.2 builds the typedef from this, and 2.1 holds a C header's
 * function to the same answer (#1619), so the two cannot describe the
 * typedef differently.
 *
 * Kept as one decision since two builders shared it (#1491, #1552); one
 * builder is left (#1929).
 */
class CallbackParameterShape {
  /**
   * ADR-029: the typedef name for a function-as-type. One encoder, so the
   * declaration site and every reference cannot spell it differently.
   */
  static typedefName(functionName: string): string {
    return `${functionName}_fp`;
  }

  /**
   * Everything a function's `_fp` typedef says, for the function `cName` is
   * the C name of. The symbol carries the resolved return type and
   * parameters, so nothing here re-resolves a name.
   */
  static typeInfo(
    cName: string,
    symbol: IFunctionSymbol,
    facts: ICallbackShapeFacts,
    wiring?: Omit<ICallbackWiring, "signature">,
  ): ICallbackTypeInfo {
    return {
      functionName: cName,
      returnType: CallbackParameterShape.returnType(symbol, facts),
      parameters: CallbackParameterShape.parameters(
        cName,
        symbol,
        facts,
        wiring,
      ),
      typedefName: CallbackParameterShape.typedefName(cName),
      returnBuffer: ReturnBuffer.parameterFor(
        symbol.returnType,
        facts.symbolTable,
      ),
    };
  }

  /**
   * #2786: the function type a function's `_fp` typedef points to, `R (P)`,
   * as 2.2 writes the typedef: what 2.1 compares another function's type with
   */
  static functionType(
    symbol: IFunctionSymbol,
    facts: ICallbackShapeFacts,
    isCppMode: boolean,
  ): IFunctionPointerSpelling {
    const info = CallbackParameterShape.typeInfo(
      symbol.fullyQualifiedCName,
      symbol,
      facts,
    );
    return CallbackTypedefFormatter.spelling(
      info.returnType,
      info.parameters,
      isCppMode,
      info.returnBuffer,
    );
  }

  /**
   * #2886: the C signature 2.2 writes for a cnx function wired to a C
   * callback, from the passing decisions 1.4 stored with the wiring. E0879
   * compares a function with a C place by this one answer, instead of the
   * `_fp` shape its declaration alone gives.
   */
  static wiredFunctionType(
    symbol: IFunctionSymbol,
    wiring: Omit<ICallbackWiring, "signature">,
    facts: ICallbackShapeFacts,
    isCppMode: boolean,
  ): IFunctionPointerSpelling {
    const info = CallbackParameterShape.typeInfo(
      symbol.fullyQualifiedCName,
      symbol,
      facts,
      wiring,
    );
    return CallbackTypedefFormatter.spelling(
      info.returnType,
      info.parameters,
      isCppMode,
      info.returnBuffer,
    );
  }

  /** The function a `typedefName` names the type of, or null for any other name */
  static functionOfTypedef(typedefName: string): string | null {
    const suffix = CallbackParameterShape.typedefName("");
    return typedefName.endsWith(suffix)
      ? typedefName.slice(0, -suffix.length)
      : null;
  }

  /** ADR-029: a function this file declares or includes is a type too (#1491) */

  static returnType(
    symbol: IFunctionSymbol,
    facts: ICallbackShapeFacts,
  ): string {
    // #1945: a function-as-type returned is its `_fp` typedef, as a parameter
    // of one is. An array return fills a buffer instead (`returnBuffer`).
    const returned = symbol.returnType;
    const callback =
      returned.kind === "array" ? null : SettledCallback.nameOf(returned);
    if (callback !== null) {
      return CallbackParameterShape.typedefName(callback);
    }
    return cTypeName(
      SymbolTypeResolver.getTypeName(returned),
      facts.symbolTable,
    );
  }

  static parameters(
    cName: string,
    symbol: IFunctionSymbol,
    facts: ICallbackShapeFacts,
    wiring?: Omit<ICallbackWiring, "signature">,
  ): Array<Required<ICallbackTypedefParameter>> {
    const byValueFacts = CallbackParameterShape.byValueFacts(facts);
    return symbol.parameters.map((param, index) => {
      const typeName = SymbolTypeResolver.getTypeName(param.type);
      // #1984: 1.4 settled the parameter's type; a callback is read off it
      const isCallback = SettledCallback.isType(param.type);
      // Spread, not re-listed: a field the shape gains reaches the typedef
      // (#1552 was a builder dropping one).
      const shape = CallbackParameterShape.shape(
        typeName,
        param.isArray,
        isCallback,
        facts,
      );
      // #1290 review: the typedef names a parameter as its prototype does
      invariant(
        param.emittedName !== null,
        `1.4 settled the C name of ${cName}'s parameter ${param.name}`,
      );
      const constDeclared = param.isArray
        ? param.isConst
        : ParameterConst.isWritten(param.isConst, typeName, isCallback);
      const passing =
        wiring === undefined
          ? null
          : ParameterByValue.passingOfDeclared(
              cName,
              index,
              byValueFacts,
              true,
              wiring.takes[index],
              symbol,
            );
      return {
        name: param.emittedName,
        ...shape,
        // An array's elements are the caller's, so a read-only one's are const
        // whatever they are, as its prototype spells them
        isConst:
          passing === null
            ? constDeclared
            : constDeclared || passing.typedefConst,
        isFunctionType: param.isCFunctionType === true,
        isArray: param.isArray,
        // ADR-071 Q6: a `mut` scalar is a pointer, as in its prototype
        // #1639: from the declaration, as a call through the type passes it
        // #2886: a wired function is passed as 1.4 settled its wiring
        isPointer:
          passing === null
            ? !ParameterByValue.ofDeclared(cName, index, byValueFacts, false)
            : !passing.byValue,
        isTypedefPointer: passing?.typedefPointer === true,
        // Already folded to literals by the symbols layer, which is exactly
        // what MISRA Rule 18.8 needs -- a dimension that is still an
        // identifier makes the typedef a variably modified type.
        arrayDims: (param.arrayDimensions ?? [])
          .map((dimension) => `[${dimension}]`)
          .join(""),
      };
    });
  }

  /** The by-value rule's facts, read off the same data */
  private static byValueFacts(facts: ICallbackShapeFacts): IByValueFacts {
    if (facts.byValue !== undefined) return facts.byValue;
    return {
      program: facts.program,
      isKnownStruct: (typeName) =>
        DeclaredTypeFacts.isStruct(facts.symbols, facts.symbolTable, typeName),
    };
  }

  private static shape(
    typeName: string,
    isArray: boolean,
    isCallback: boolean,
    facts: ICallbackShapeFacts,
  ): {
    type: string;
    isStruct: boolean;
    isString: boolean;
    isOpaqueHandle: boolean;
  } {
    // ADR-006: struct-ness drives reference semantics. A C++ namespaced
    // struct arrives in its `::` spelling, the one 1.3 stored (#2116).
    const isStruct = DeclaredTypeFacts.isStruct(
      facts.symbols,
      facts.symbolTable,
      typeName,
    );

    // ADR-029: a parameter whose type is itself a function-as-type.
    if (isCallback) {
      // Function pointers are already pointers.
      return {
        type: CallbackParameterShape.typedefName(typeName),
        isStruct,
        isString: false,
        isOpaqueHandle: false,
      };
    }
    // ADR-045: a `string<N>` parameter is `char*` in C. Decided HERE, not in
    // either caller's renderer, because that is where the two disagreed: the
    // parse-tree renderer answered `char` (the ELEMENT type) and the symbol
    // renderer answered `string<8>` (cnx surface syntax, not C at all, and
    // rejected by cc while the transpiler exited 0). Both are now wrong in one
    // place instead of differently wrong in two -- which is the property this
    // method exists to hold, and the one its comment already claimed.
    if (!isArray && TypeCheckUtils.isSizedStringName(typeName)) {
      return {
        type: "char*",
        isStruct: false,
        isString: true,
        isOpaqueHandle: false,
      };
    }

    // ADR-030: an opaque handle is a pointer in the typedef exactly as it is in
    // the prototype -- `Dev*` in C and C++ alike, and an array of them an array
    // of pointers (#996). The typedef IS the function's type, so it reads the
    // decision the prototype reads rather than asking struct-ness, which never
    // answered for an incomplete type: `typedef void (*aPoke_fp)(Dev)` stood
    // beside `void aPoke(Dev* d)`. Not ADR-006 reference semantics, so not
    // `isStruct` -- which is also what keeps an unmodified handle free of the
    // auto-const its prototype never takes.
    if (ForeignTypeFacts.isHandleType(typeName, facts.symbolTable)) {
      return {
        type: cTypeName(typeName, facts.symbolTable),
        isStruct: false,
        isString: false,
        isOpaqueHandle: true,
      };
    }

    // ADR-006: a struct parameter is a pointer in C and a reference in C++,
    // which the formatter spells from `isStruct`.
    return {
      type: cTypeName(typeName, facts.symbolTable),
      isStruct,
      isString: false,
      isOpaqueHandle: false,
    };
  }
}

export default CallbackParameterShape;
