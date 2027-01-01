import AnonymousStructName from "./AnonymousStructName";
import FunctionPointerSpelling from "./FunctionPointerSpelling";
import PointerLevels from "./PointerLevels";
import TypedefChain from "./TypedefChain";
import type IFunctionPointerReading from "./types/IFunctionPointerReading";
import type IFunctionPointerSpelling from "./types/IFunctionPointerSpelling";
import type ITypeAsRead from "../types/symbols/ITypeAsRead";
import type TTypedefLookup from "./types/TTypedefLookup";
import type ITypeLayers from "./types/ITypeLayers";
import type ITypeSpelling from "./types/ITypeSpelling";
import type ITypeWalk from "./types/ITypeWalk";

/** More pointer levels than a typedef chain of any valid header holds */
const MAX_TYPEDEF_HOPS = 8;

type TFunctionPointerParameter = {
  readonly type: string;
  readonly isConst: boolean;
  readonly isArray: boolean;
  readonly isVolatile?: boolean;
  readonly isReference?: boolean;
  readonly isFunctionPointer?: boolean;
  readonly functionParameters?: string;
  readonly spelledPointer?: ITypeAsRead;
};

/**
 * A C type followed through its typedefs, and the function type a pointer to
 * a function points to: one reading for every reader of a C function pointer
 * and of what it takes (#2886).
 */
class CFunctionType {
  /**
   * Each spelling a C type has, its typedefs followed: `text_t`, then the
   * `const char*` it names. The chain ends at a name that is no typedef, or
   * one already seen. A C++ header's typedef or `using` alias is one too
   * (Devin, #2746: `HandlerAlias**` read as no pointer to a `Handler`).
   */
  static spellings(
    type: string,
    symbols: TTypedefLookup | null,
  ): ITypeSpelling[] {
    const found: ITypeSpelling[] = [
      {
        text: type,
        typedefConst: false,
        namingTypedefConst: false,
        isFunctionType: false,
      },
    ];
    let typedefConst = false;
    for (const typedef of TypedefChain.of(type, symbols)) {
      typedefConst ||= typedef.isConst;
      found.push({
        text: typedef.type,
        typedefConst,
        namingTypedefConst: typedef.isConst,
        isFunctionType: typedef.isFunctionType,
      });
    }
    return found;
  }

  /**
   * #2886: the one reading of a header parameter whose C type takes a
   * function, as C reads the parameter: a function-pointer declarator
   * (`void (*cb)(T)`), a function type itself (`void fn(T)`, which C adjusts
   * to a pointer, C11 6.7.6.3p8), a pointer to one, or a typedef of any of
   * those. An array takes no function: C adjusts it to a pointer to its
   * elements. Null for any other parameter.
   */
  static readingOfParameter(
    parameter: TFunctionPointerParameter,
    symbols: TTypedefLookup | null,
  ): IFunctionPointerReading | null {
    if (parameter.isArray) return null;
    if (
      parameter.isFunctionPointer === true &&
      parameter.functionParameters !== undefined
    ) {
      const function_ = {
        result: PointerLevels.qualified(
          parameter.type,
          parameter.isConst,
          parameter.isVolatile === true,
        ),
        parameters: parameter.functionParameters,
      };
      return {
        function: function_,
        name: FunctionPointerSpelling.pointerTo(function_),
        fromDeclarator: true,
      };
    }
    const read = parameter.spelledPointer ?? {
      type: parameter.type,
      isConst: parameter.isConst,
    };
    const walked = CFunctionType.walk(read.type, symbols);
    if (walked.depth === 0 && parameter.isReference === true) {
      return null;
    }
    if (walked.depth > 1 || walked.innermost.function === null) return null;
    return {
      function: walked.innermost.function,
      name: parameter.type,
      fromDeclarator: false,
    };
  }

  /**
   * The function type a C type takes, its typedefs followed:
   * `uint8_t (int32_t, const char*)` for a `Callback`, for a `Handler*` of a
   * function type `Handler`, for `uint8_t (*)(int32_t, const char*)`, and
   * for the function type `Handler` itself, which C adjusts to a pointer
   * when it is a parameter (C11 6.7.6.3p8). Null for any other type, and for
   * a pointer to a pointer to a function.
   */
  static functionPointedTo(
    type: string,
    symbols: TTypedefLookup | null,
  ): IFunctionPointerSpelling | null {
    const walked = CFunctionType.walk(type, symbols);
    return walked.depth <= 1 ? walked.innermost.function : null;
  }

  /**
   * A C type's pointers, counted through its typedefs, and the type the last
   * of them points to: `Dev**` is two to `struct _dev`, `Same**` two to the
   * function type `Same` names, and a `Callback` one to its function type. A
   * function type ends the walk, since nothing it holds is a pointer of its
   * own (#2774: `Same**` was counted three deep, a `Callback` two).
   */
  static walk(type: string, symbols: TTypedefLookup | null): ITypeWalk {
    let innermost = CFunctionType.layersOf(CFunctionType.spelled(type));
    let depth = innermost.pointers;
    for (
      let hop = 0;
      hop < MAX_TYPEDEF_HOPS && innermost.function === null;
      hop++
    ) {
      const chain = CFunctionType.spellings(innermost.under, symbols);
      if (chain.length === 1) break;
      innermost = CFunctionType.layersOf(chain[chain.length - 1]);
      depth += innermost.pointers;
    }
    return { depth, innermost };
  }

  /**
   * A C type's own pointers and what they point to: `Dev**` is two pointers
   * to `Dev`, and `uint8_t (*)(int32_t)` one to the function type `uint8_t
   * (int32_t)`. A spelling its typedef declares a function type is no
   * pointer, whatever its result and its parameters hold.
   */
  static layersOf(spelling: ITypeSpelling): ITypeLayers {
    const functionType = spelling.isFunctionType
      ? FunctionPointerSpelling.ofFunctionType(spelling.text)
      : null;
    if (functionType !== null) {
      return {
        pointers: 0,
        under: spelling.text,
        function: CFunctionType.withTypedefConst(functionType, spelling),
      };
    }
    const pointer = FunctionPointerSpelling.of(spelling.text);
    if (pointer !== null) {
      const function_ = CFunctionType.withTypedefConst(pointer, spelling);
      return {
        pointers: 1,
        under: `${function_.result} ${function_.parameters}`,
        function: function_,
      };
    }
    return {
      pointers: CFunctionType.stars(spelling.text),
      under: CFunctionType.withoutPointers(spelling.text),
      function: null,
    };
  }

  /** A type as written, which no typedef was followed to reach */
  static spelled(type: string): ITypeSpelling {
    return {
      text: type,
      typedefConst: false,
      namingTypedefConst: false,
      isFunctionType: false,
    };
  }

  /**
   * A function type a typedef names, with the `const` 1.3 keeps apart from
   * the typedef's type: it is the result's, `typedef const char*
   * (*label_fn)(void)` returns a `const char*` (#1498)
   */
  private static withTypedefConst(
    type: IFunctionPointerSpelling,
    spelling: ITypeSpelling,
  ): IFunctionPointerSpelling {
    return spelling.namingTypedefConst
      ? { ...type, result: `const ${type.result}` }
      : type;
  }

  private static stars(type: string): number {
    return AnonymousStructName.outsideOf(type).split("*").length - 1;
  }

  /** A type without its pointers and qualifiers, its `struct` kept */
  private static withoutPointers(type: string): string {
    return (
      AnonymousStructName.of(type)?.name ??
      TypedefChain.unqualified(type.replaceAll("*", " ")).trim()
    );
  }
}

export default CFunctionType;
