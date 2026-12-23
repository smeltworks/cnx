import CPointerParameter from "./CPointerParameter";
import TypedefChain from "./TypedefChain";
import type ICTypeNames from "./types/ICTypeNames";

/** What 2.1's checks and 2.2's plan read of one C parameter (#2348 review) */
interface ICStringParameter {
  readonly type: string;
  readonly isArray?: boolean;
  /** An array's sizes, leading first: one, `text[]`, is a `char*` */
  readonly arrayDimensions?: ReadonlyArray<number | string>;
}

/**
 * #2348 review: a concatenation or a substring handed to a C function is built
 * into a temporary when the parameter it is written for points to `char`:
 * `char*`, `const char*`, a typedef of one (`text_t`), or a `char` array
 * parameter, which C passes as a pointer -- of one dimension: C passes
 * `char names[2][16]` as a pointer to its rows (#1498 review). 2.1 judges the built argument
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
        parameter.arrayDimensions?.length === 1 &&
        CStringArgument.baseOf(
          TypedefChain.unqualified(parameter.type),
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
   * #1609 (ADR-046): the accept side of the same read -- a `const char*`
   * one pointer deep, typedefs followed, its characters const: the only
   * spelling a place may take where a cnx `cstring` goes. Where a
   * function's parameter is a cstring, this is what its C typedef's
   * parameter at that position must be, and nothing else: a writable
   * `char *`, a `char**`, an `int *` or a non-pointer C++ binding would
   * fail the emitted `const char*` at the compiler while the transpiler
   * exits 0.
   */
  static constCharPointer(type: string, names: ICTypeNames): boolean {
    const pointee = CStringArgument.pointee(type, names);
    return pointee?.name === "char" && pointee.isConst;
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
    const spellings = CPointerParameter.spellings(name, names.symbolTable);
    for (const [index, spelling] of spellings.entries()) {
      const base = TypedefChain.unqualified(spelling.text);
      const baseConst = isConst || spelling.typedefConst;
      const integer = names.program.headerIntegerType(base);
      if (integer !== null) return { name: integer, isConst: baseConst };
      const next = spellings[index + 1];
      if (
        next === undefined ||
        next.text.includes("*") ||
        next.text.includes("(")
      ) {
        return { name: base, isConst: baseConst };
      }
    }
    return { name, isConst };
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
    const pointer = CPointerParameter.spellings(type, names.symbolTable).find(
      (spelling) => CPointerParameter.pointee(spelling.text) !== null,
    );
    if (pointer === undefined) return null;
    // What it points to is const as the typedef spelling the `*` keeps it
    // apart (`typedef const char* text_t`), or as it is spelled. A `const`
    // on a typedef of that typedef is the pointer's own (#2541: `typedef
    // const text_t fixed_t`), which says nothing of what it points to.
    const head = pointer.text.slice(0, pointer.text.indexOf("*")).split(/\s+/);
    return {
      text: pointer.text.trim(),
      pointeeConst: pointer.namingTypedefConst || head.includes("const"),
    };
  }
}

export default CStringArgument;
