import type IProgram from "../types/IProgram";
import type IByValueFacts from "./types/IByValueFacts";
import type IFunctionSymbol from "../types/symbols/IFunctionSymbol";
import type IParameterInfo from "../types/symbols/IParameterInfo";
import SymbolGuards from "../types/symbols/SymbolGuards";
import CNX_TO_C_TYPE_MAP from "./constants/TypeMappings";
import invariant from "./invariant";
import SymbolTypeResolver from "./TypeResolver";
import SettledCallback from "./SettledCallback";

/**
 * #1639: whether a cnx function's parameter is passed by value, decided from
 * its declaration. `ParameterPassing` (2.2) and the `_fp` shape a callback
 * slot is checked against (2.1, #1619) both read this one answer.
 */
class ParameterByValue {
  /**
   * The function `functionName` as 1.4 settled it. A cnx function 2.1 checks
   * or 2.2 plans always has a settled symbol under its C name, so a missing
   * one is a defect, not a "no".
   */
  static settledFunction(
    functionName: string | null,
    state: { readonly program: IProgram | null },
  ): IFunctionSymbol {
    const symbol =
      functionName === null
        ? undefined
        : state.program?.symbolByCName(functionName);
    invariant(
      symbol !== undefined && SymbolGuards.isFunction(symbol),
      `a cnx function has a settled symbol under its C name (missing ${functionName})`,
    );
    return symbol;
  }

  /** The parameters of `functionName` as 1.4 settled them */
  static settledParameters(
    functionName: string | null,
    state: { readonly program: IProgram | null },
  ): ReadonlyArray<IParameterInfo> {
    return ParameterByValue.settledFunction(functionName, state).parameters;
  }

  /**
   * #1639: parameter `paramIndex` of `functionName`, read off its settled
   * declaration. A call through a callback value (`isDirectCall` false) and
   * the `_fp` typedef that call is checked against both ask this, so neither
   * can pass the parameter differently.
   */
  static ofDeclared(
    functionName: string,
    paramIndex: number,
    facts: IByValueFacts,
    isDirectCall: boolean,
  ): boolean {
    const param = ParameterByValue.settledParameters(functionName, facts)[
      paramIndex
    ];
    return ParameterByValue.of(
      functionName,
      param.name,
      SymbolTypeResolver.getTypeName(param.type),
      param.isArray,
      param.isOpaqueHandle === true,
      SettledCallback.isType(param.type),
      facts,
      isDirectCall,
    );
  }

  private static of(
    functionName: string,
    paramName: string,
    typeName: string,
    isArray: boolean,
    isOpaqueHandle: boolean,
    isCallback: boolean,
    facts: IByValueFacts,
    isDirectCall: boolean,
  ): boolean {
    if (isArray || isOpaqueHandle) return false;
    const program = facts.program;

    // ADR-071 Q6: a read-only scalar, by its declaration (1.4)
    if (program?.passByValueParams().get(functionName)?.has(paramName)) {
      return true;
    }

    // ADR-029: a function pointer is a value. 1.4 settled the parameter's
    // type as a callback, so this holds even before this file registers its
    // callback type, as for the `_fp` typedef of a function declared ahead
    // of the one it takes (#1929) -- and is read, not decided again (#1984).
    if (isCallback) {
      return true;
    }

    // A C++ namespaced struct arrives as `hw::Dev`, the spelling 1.3 stored
    // and the struct registry keys (#1520, #2116)
    const isKnownStruct = facts.isKnownStruct(typeName);

    // #1603: a callback-compatible function whose typedef does not resolve
    // takes a struct by value, as such typedefs usually do
    if (
      isDirectCall &&
      isKnownStruct &&
      program?.callbackCompatibleFunctions().has(functionName)
    ) {
      return true;
    }

    // ADR-006: a struct, primitive, enum or string goes through a pointer.
    // Issue #551: anything else -- an external typedef or enum -- is a value.
    // #1609 (ADR-046, #2311): except a primitive whose mapped C type is
    // ALREADY a pointer. A `cstring` is `const char*`: the pointer is the
    // value, so it goes by value like an opaque handle -- `mut` or not --
    // and the `*` this rule adds for a primitive would be one too many
    // (a `const char**` parameter reads a string's bytes as a pointer, and
    // in C++ a `const char*&` takes an argument no call can bind). #1600
    // was the
    // same class for `string<N>`; #1722's opaque handle is the other.
    return !(
      isKnownStruct ||
      ParameterByValue.isStringType(typeName) ||
      (ParameterByValue.isKnownPrimitiveType(typeName) &&
        !ParameterByValue.isPointerValuedPrimitive(typeName)) ||
      (program?.knownEnums().has(typeName) ?? false)
    );
  }

  /** Check if a type is a known primitive type */
  static isKnownPrimitiveType(typeName: string): boolean {
    return !!CNX_TO_C_TYPE_MAP[typeName];
  }

  /**
   * Whether the primitive's mapped C type is itself a pointer (#1609).
   * Derived from `CNX_TO_C_TYPE_MAP`, the one place that spells a primitive's
   * C type, so a type added to the map as a pointer cannot re-derive its
   * own passing here. `cstring` is the only entry today; `ISR` spells a
   * name, not a declarator, and is unchanged.
   */
  private static isPointerValuedPrimitive(typeName: string): boolean {
    return (CNX_TO_C_TYPE_MAP[typeName] ?? "").trim().endsWith("*");
  }

  /**
   * Whether a parameter's C type is the one its declaration spells, whatever C
   * callback type its function is wired to (ADR-046, #1609): a `cstring`,
   * `const char*` already, and an array of them. No typedef decides how it is
   * passed (2.2's `ParameterPassing`), and its `mut` does not answer to the
   * typedef's pointer (ADR-071's rule): 2.1 compares the two C types instead
   * (`FunctionTypeFacts`).
   */
  static keepsDeclaredCType(parameter: Pick<IParameterInfo, "type">): boolean {
    return ParameterByValue.isPointerValuedPrimitive(
      SymbolTypeResolver.getTypeName(parameter.type),
    );
  }

  /**
   * One of those that is no array: the function holds a copy of the pointer,
   * `mut` or not, so it cannot change its caller's (2.1's `ArgumentWrite`),
   * and a `mut` one is copied into a local the body writes (1.4's
   * `LexicalFrames`). C passes an array's address, and its elements are the
   * caller's.
   */
  static isPointerValuedParameter(
    parameter: Pick<IParameterInfo, "type" | "isArray">,
  ): boolean {
    return !parameter.isArray && ParameterByValue.keepsDeclaredCType(parameter);
  }

  /**
   * Issue #551: Check if a type is a string type (string<N>).
   * String parameters use pass-by-reference (passed as char*).
   */
  static isStringType(typeName: string): boolean {
    return typeName.startsWith("string<") || typeName === "string";
  }
}

export default ParameterByValue;
