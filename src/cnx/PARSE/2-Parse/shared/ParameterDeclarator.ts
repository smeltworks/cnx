import ArrayDimensionText from "../../../utils/ArrayDimensionText";
import FunctionPointerSpelling from "../../../utils/FunctionPointerSpelling";
import DeclaratorTypes from "./DeclaratorTypes";

/**
 * What a parameter's declarator says beyond its name and its pointers, read
 * from the text after the pointers (`data[4]`, `[2][8]`, `(*make)(void)`). One
 * reading for the C and the C++ lowering (#2745): the C++ one had none, so an
 * array parameter in a `.hpp` was no array.
 */
/** The qualifiers a pointer's `*` may carry: `* const` */
const POINTER_QUALIFIERS: ReadonlySet<string> = new Set([
  "const",
  "volatile",
  "restrict",
  "__restrict",
]);

const IDENTIFIER = /^[A-Za-z_]\w*$/;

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
    arrayDimensions?: (number | string)[];
    constPointerElement?: true;
    isNestedDeclarator?: true;
    isFunctionPointer?: true;
    isVolatile?: true;
  } {
    const qualifiers = isVolatile ? { isVolatile: true as const } : {};
    if (directText.includes("(")) {
      const rows = ParameterDeclarator.rowsOfPointerToArray(directText);
      return {
        ...qualifiers,
        isNestedDeclarator: true,
        // `(*make)(void)`: a pointer to a function returning `type` (#2348 review)
        ...(FunctionPointerSpelling.isDeclarator(directText) && {
          isFunctionPointer: true as const,
        }),
        // `(*rows)[4]` is the parameter `rows[][4]` (C11 6.7.6.3p7): the
        // sizes of its rows, after one nothing writes (#1498 review)
        ...(rows !== null && {
          arrayDimensions: ["", ...ArrayDimensionText.parseC(rows)],
        }),
      };
    }
    const open = directText.indexOf("[");
    if (open < 0) return qualifiers;
    return {
      ...qualifiers,
      // Each size read as C reads it, as a header variable's is: `[0x10]`
      // is 16, so an argument's shape is judged against it (#1498 review)
      arrayDimensions: ArrayDimensionText.parseC(directText.slice(open)),
      // `char *const names[2]`: the callee writes no element (#1498 review)
      ...(DeclaratorTypes.isConstPointer({ pointerLevels }) && {
        constPointerElement: true as const,
      }),
    };
  }

  /**
   * `(*rows)[4]`, `(*)[2][8]`: the sizes after a declarator of one pointer,
   * to an array -- the `*`, its qualifiers, and the parameter's name if it
   * has one, in the parentheses. Null for any other nested declarator. Read
   * word by word: a pattern for it splits one run of spaces between its
   * quantifiers in many ways (SonarCloud S8786).
   */
  private static rowsOfPointerToArray(directText: string): string | null {
    const text = directText.trim();
    const close = text.indexOf(")");
    if (!text.startsWith("(") || close < 0) return null;
    const words = text
      .slice(1, close)
      .replaceAll("*", " * ")
      .split(/\s+/)
      .filter(Boolean);
    const name = words.length > 1 ? words[words.length - 1] : undefined;
    if (
      words[0] !== "*" ||
      !words.slice(1, -1).every((word) => POINTER_QUALIFIERS.has(word)) ||
      (name !== undefined && !IDENTIFIER.test(name))
    ) {
      return null;
    }
    // `[2] [8]` splits on `]` to `[2`, ` [8` and a trailing empty part
    const rows = text.slice(close + 1).trim();
    return rows.endsWith("]") &&
      rows
        .split("]")
        .slice(0, -1)
        .every((size) => size.trim().startsWith("["))
      ? rows
      : null;
  }
}

export default ParameterDeclarator;
