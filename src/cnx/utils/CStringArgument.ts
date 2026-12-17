import CPointerParameter from "./CPointerParameter";
import type IResolvedSymbols from "../types/IResolvedSymbols";

/** What 2.1's checks and 2.2's plan read of one C parameter (#2348 review) */
interface ICStringParameter {
  readonly type: string;
  readonly isArray?: boolean;
}

/**
 * #2348 review: a concatenation or a substring handed to a C function is built
 * into a temporary when the parameter it is written for points to `char`:
 * `char*`, `const char*`, a typedef of one (`text_t`), or a `char` array
 * parameter, which C passes as a pointer. 2.1 judges the built argument
 * (E0915, E0947, E0948) and 2.2 plans its temporary from this one answer. A
 * pointer the callee returns may point into it when it can point at
 * characters: to a `char` of any sign, or to `void`.
 */
class CStringArgument {
  static isBuiltFor(
    parameter: ICStringParameter | undefined,
    symbols: IResolvedSymbols | null,
  ): boolean {
    if (parameter === undefined) return false;
    if (parameter.isArray === true) {
      return (
        CStringArgument.baseOf(
          CPointerParameter.unqualified(parameter.type),
          false,
          symbols,
        ).name === "char"
      );
    }
    return CStringArgument.pointee(parameter.type, symbols)?.name === "char";
  }

  static mayPointInto(
    returnType: string | null,
    symbols: IResolvedSymbols | null,
  ): boolean {
    if (returnType === null) return false;
    const pointee = CStringArgument.pointee(returnType, symbols)?.name;
    return (
      pointee === "char" ||
      pointee === "signed char" ||
      pointee === "unsigned char" ||
      pointee === "void"
    );
  }

  /**
   * #2348 review: a `char*` C may write the characters through -- a pointer
   * to `char` that is not const, or a typedef of one. A `cstring` is
   * `const char*` (ADR-046), so it cannot land there.
   */
  static isWritableCharPointer(
    type: string,
    symbols: IResolvedSymbols | null,
  ): boolean {
    const pointee = CStringArgument.pointee(type, symbols);
    return pointee?.name === "char" && !pointee.isConst;
  }

  /**
   * What a type of one pointer points to, and whether it is const, typedefs
   * followed on both sides of the `*` (`character*` with `typedef char
   * character` points to `char`); null for any other type
   */
  private static pointee(
    type: string,
    symbols: IResolvedSymbols | null,
  ): { readonly name: string; readonly isConst: boolean } | null {
    const pointer = CStringArgument.pointerOf(type, symbols);
    const pointee =
      pointer === null ? null : CPointerParameter.pointee(pointer.text);
    return pointer === null || pointee === null
      ? null
      : CStringArgument.baseOf(pointee, pointer.pointeeConst, symbols);
  }

  /** A type name with its typedefs of a type that is no pointer followed */
  private static baseOf(
    name: string,
    isConst: boolean,
    symbols: IResolvedSymbols | null,
  ): { readonly name: string; readonly isConst: boolean } {
    const spellings = CPointerParameter.spellings(name, symbols);
    const pointerAt = spellings.findIndex(
      (spelling, index) =>
        index > 0 &&
        (spelling.text.includes("*") || spelling.text.includes("(")),
    );
    const base = spellings[(pointerAt < 0 ? spellings.length : pointerAt) - 1];
    return {
      name: CPointerParameter.unqualified(base.text),
      isConst: isConst || base.typedefConst,
    };
  }

  /**
   * The spelling of one pointer a type is, typedefs followed, and whether it
   * points to const: spelled so, or by a typedef's specifiers (`typedef
   * const char* text_t`, whose `const` 1.3 keeps apart). Null for any other.
   */
  private static pointerOf(
    type: string,
    symbols: IResolvedSymbols | null,
  ): { readonly text: string; readonly pointeeConst: boolean } | null {
    const pointer = CPointerParameter.spellings(type, symbols).find(
      (spelling) => CPointerParameter.pointee(spelling.text) !== null,
    );
    if (pointer === undefined) return null;
    const head = pointer.text.slice(0, pointer.text.indexOf("*")).split(/\s+/);
    return {
      text: pointer.text.trim(),
      pointeeConst: pointer.typedefConst || head.includes("const"),
    };
  }
}

export default CStringArgument;
