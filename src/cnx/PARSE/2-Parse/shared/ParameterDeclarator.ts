import FunctionPointerSpelling from "../../../utils/FunctionPointerSpelling";
import DeclaratorTypes from "./DeclaratorTypes";

/**
 * What a parameter's declarator says beyond its name and its pointers, read
 * from the text after the pointers (`data[4]`, `[2][8]`, `(*make)(void)`). One
 * reading for the C and the C++ lowering (#2745): the C++ one had none, so an
 * array parameter in a `.hpp` was no array.
 */
class ParameterDeclarator {
  /** `data[4]`, or `[2][8]` with no name: an array, which decays to a pointer */
  static isArray(directText: string): boolean {
    return directText.includes("[") && directText.includes("]");
  }

  /**
   * #1619: what a parameter's type string cannot carry -- a `volatile`
   * pointee, each `[...]` of an array, and whether the declarator nests (`(*f)(void)`, `(*rows)[4]`,
   * `f(void)`), which makes it a pointer to a function or to an array. An
   * array's element is the pointer its last `*` declares, so that `*`'s
   * `const` is the element's (`pointerLevels`, outermost first).
   */
  static extras(
    isVolatile: boolean,
    directText: string,
    pointerLevels: ReadonlyArray<readonly string[]>,
  ): {
    arrayDimensions?: string[];
    constPointerElement?: true;
    isNestedDeclarator?: true;
    isFunctionPointer?: true;
    isVolatile?: true;
  } {
    const qualifiers = isVolatile ? { isVolatile: true as const } : {};
    if (directText.includes("(")) {
      return {
        ...qualifiers,
        isNestedDeclarator: true,
        // `(*make)(void)`: a pointer to a function returning `type` (#2348 review)
        ...(FunctionPointerSpelling.isDeclarator(directText) && {
          isFunctionPointer: true as const,
        }),
      };
    }
    const open = directText.indexOf("[");
    if (open < 0) return qualifiers;
    // `[4][8]` splits on `]` to `[4`, `[8`, and a trailing empty part
    const dimensions = directText
      .slice(open)
      .split("]")
      .filter((part) => part.startsWith("["))
      .map((part) => part.slice(1));
    return {
      ...qualifiers,
      arrayDimensions: dimensions,
      // `char *const names[2]`: the callee writes no element (#1498 review)
      ...(DeclaratorTypes.isConstPointer({ pointerLevels }) && {
        constPointerElement: true as const,
      }),
    };
  }
}

export default ParameterDeclarator;
