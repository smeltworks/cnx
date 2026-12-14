import CPointerParameter from "./CPointerParameter";
import type ICTypeNames from "./types/ICTypeNames";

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
    names: ICTypeNames,
  ): boolean {
    if (parameter === undefined) return false;
    if (parameter.isArray === true) {
      return (
        CStringArgument.baseOf(
          CStringArgument.unqualified(parameter.type),
          false,
          names,
        ).name === "char"
      );
    }
    return CStringArgument.pointee(parameter.type, names)?.name === "char";
  }

  static mayPointInto(returnType: string | null, names: ICTypeNames): boolean {
    if (returnType === null) return false;
    const pointee = CStringArgument.pointee(returnType, names)?.name;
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
  static isWritableCharPointer(type: string, names: ICTypeNames): boolean {
    const pointee = CStringArgument.pointee(type, names);
    return pointee?.name === "char" && !pointee.isConst;
  }

  /**
   * What a type of one pointer points to, and whether it is const, typedefs
   * followed on both sides of the `*` (`character*` with `typedef char
   * character` points to `char`); null for any other type
   */
  private static pointee(
    type: string,
    names: ICTypeNames,
  ): { readonly name: string; readonly isConst: boolean } | null {
    const pointer = CStringArgument.pointerOf(type, names);
    const pointee =
      pointer === null ? null : CPointerParameter.pointee(pointer.text);
    return pointer === null || pointee === null
      ? null
      : CStringArgument.baseOf(pointee, pointer.pointeeConst, names);
  }

  /**
   * A type name with its typedefs of a type that is no pointer followed. A
   * `<stdint.h>`-family name is the type the compiler's macros give it:
   * `uint8_t` is `unsigned char` whether or not the run declared a typedef
   * of it, and avr-libc's, `typedef unsigned int uint8_t
   * __attribute__((__mode__(__QI__)))`, is not followed.
   */
  private static baseOf(
    name: string,
    isConst: boolean,
    names: ICTypeNames,
  ): { readonly name: string; readonly isConst: boolean } {
    const seen = new Set<string>();
    let base = name;
    let baseConst = isConst;
    for (;;) {
      const integer = names.program.headerIntegerType(base);
      if (integer !== null) return { name: integer, isConst: baseConst };
      const symbol = seen.has(base)
        ? undefined
        : names.symbolTable.getCSymbol(base);
      seen.add(base);
      if (
        symbol?.kind !== "type" ||
        typeof symbol.type !== "string" ||
        symbol.type.includes("*") ||
        symbol.type.includes("(")
      ) {
        return { name: base, isConst: baseConst };
      }
      baseConst ||= symbol.isConst === true;
      base = CStringArgument.unqualified(symbol.type);
    }
  }

  /**
   * The spelling of one pointer a type is, and whether it points to const:
   * spelled so, or the pointer a typedef names, as the table reads it
   * (`typedef const char* text_t`, whose `const` 1.3 keeps apart; #2541:
   * `typedef const text_t fixed_t` makes the pointer const, not what it
   * points to). Null for any other.
   */
  private static pointerOf(
    type: string,
    names: ICTypeNames,
  ): { readonly text: string; readonly pointeeConst: boolean } | null {
    const pointer =
      CPointerParameter.pointee(type) === null
        ? names.symbolTable.pointerTypedefOf(CStringArgument.unqualified(type))
        : { type: type.trim(), isConst: false };
    if (pointer === null || CPointerParameter.pointee(pointer.type) === null) {
      return null;
    }
    // What it points to is const as 1.3 keeps it apart, or as it is spelled
    const head = pointer.type.slice(0, pointer.type.indexOf("*")).split(/\s+/);
    return {
      text: pointer.type,
      pointeeConst: pointer.isConst || head.includes("const"),
    };
  }

  private static unqualified(type: string): string {
    return type
      .replaceAll(/\b(?:const|volatile)\b/g, "")
      .replaceAll(/\s+/g, " ")
      .trim();
  }
}

export default CStringArgument;
