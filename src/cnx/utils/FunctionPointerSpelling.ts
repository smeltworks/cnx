import type IFunctionPointerSpelling from "./types/IFunctionPointerSpelling";

/**
 * FunctionPointerSpelling - the one reading of a C spelling of a pointer to a
 * function, `R (*)(P)`: what calling it gives, and its parameter list.
 *
 * Every reader that asks "is this C type a function pointer" asks this, for
 * one spelling, or `ForeignTypeFacts.functionPointerSpelling` for a type
 * whose typedefs it follows (#1498). Four readers each tested the text for
 * `(*)` before, and one parsed the declarator; they disagreed on nothing
 * they were shown, and nothing made them agree on the next shape.
 *
 * String operations rather than a regex, to avoid backtracking (SonarCloud
 * S5852).
 */
class FunctionPointerSpelling {
  /** The function pointer `type` spells; null for any other spelling */
  static of(type: string): IFunctionPointerSpelling | null {
    // The `(*` that opens the declarator: a `*` before it is the result's,
    // `char* (*)(void)` (#2543: the first `*` was taken, so a function
    // pointer returning a pointer was no function pointer)
    let open = type.indexOf("(");
    while (
      open >= 0 &&
      !type
        .slice(open + 1)
        .trimStart()
        .startsWith("*")
    ) {
      open = type.indexOf("(", open + 1);
    }
    const star = open < 0 ? -1 : type.indexOf("*", open);
    const close = star < 0 ? -1 : type.indexOf(")", star);
    if (open < 0 || close < 0) return null;
    const between = type.slice(open + 1, star) + type.slice(star + 1, close);
    const parameters = type.slice(close + 1).trim();
    if (
      between.trim() !== "" ||
      !parameters.startsWith("(") ||
      !parameters.endsWith(")")
    ) {
      return null;
    }
    const result = type.slice(0, open).trim();
    return result === "" ? null : { result, parameters };
  }
}

export default FunctionPointerSpelling;
