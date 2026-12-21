import type IFunctionPointerSpelling from "./types/IFunctionPointerSpelling";

/** A C declarator of a pointer to a function, `R (*name)(P)`, in its parts */
interface IDeclaratorParts {
  readonly result: string;
  readonly name: string;
  readonly parameters: string;
}

/**
 * FunctionPointerSpelling - the one reading of C text that spells a pointer
 * to a function: a type, `R (*)(P)`, or a parameter's declarator,
 * `(*make)(void)`.
 *
 * Every reader that asks whether C text spells a function pointer asks this,
 * for one spelling, or `ForeignTypeFacts.functionPointerSpelling` for a type
 * whose typedefs it follows (#1498). Four readers each tested the text for
 * `(*)` before, one parsed the declarator, and the parameter declarator had
 * a regex of its own; they disagreed on nothing they were shown, and
 * nothing made them agree on the next shape. The C and C++ parsers read a
 * declaration's declarator from its parse tree, where it is structure, not
 * text.
 *
 * String operations rather than a regex, to avoid backtracking (SonarCloud
 * S5852).
 */
class FunctionPointerSpelling {
  /** The function pointer `type` spells; null for any other spelling */
  static of(type: string): IFunctionPointerSpelling | null {
    const parts = FunctionPointerSpelling.partsOf(type);
    if (parts === null || parts.name !== "" || parts.result === "") {
      return null;
    }
    return { result: parts.result, parameters: parts.parameters };
  }

  /**
   * Whether a parameter's declarator, the text after its type and its
   * pointers, declares a pointer to a function: `(*make)(void)`, or
   * `(*)(int)` with no name. `(*rows)[4]` points to an array, and `f(void)`
   * is a function
   */
  static isDeclarator(declarator: string): boolean {
    const parts = FunctionPointerSpelling.partsOf(declarator);
    return parts !== null && parts.result === "" && /^\w*$/.test(parts.name);
  }

  /**
   * `R (*name)(P)` in its parts, any of `R` and `name` empty; null for text
   * that spells no pointer to a function
   */
  private static partsOf(text: string): IDeclaratorParts | null {
    // The `(*` that opens the declarator: a `*` before it is the result's,
    // `char* (*)(void)` (#2543: the first `*` was taken, so a function
    // pointer returning a pointer was no function pointer)
    let open = text.indexOf("(");
    while (
      open >= 0 &&
      !text
        .slice(open + 1)
        .trimStart()
        .startsWith("*")
    ) {
      open = text.indexOf("(", open + 1);
    }
    const star = open < 0 ? -1 : text.indexOf("*", open);
    const close = star < 0 ? -1 : text.indexOf(")", star);
    if (open < 0 || close < 0) return null;
    const parameters = text.slice(close + 1).trim();
    if (
      text.slice(open + 1, star).trim() !== "" ||
      !parameters.startsWith("(") ||
      !parameters.endsWith(")")
    ) {
      return null;
    }
    return {
      result: text.slice(0, open).trim(),
      name: text.slice(star + 1, close).trim(),
      parameters,
    };
  }
}

export default FunctionPointerSpelling;
