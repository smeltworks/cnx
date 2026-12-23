import type ICFunctionSymbol from "../types/symbols/c/ICFunctionSymbol";
import type IFunctionPointerSpelling from "./types/IFunctionPointerSpelling";
import ParenthesizedPointer from "./ParenthesizedPointer";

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
   * The result and the parameter list of a function type, `R (P)`, as a
   * function typedef records it (#2774). Whether a typedef names a function
   * type is its symbol's `isFunctionType`, decided from its declarator: text
   * alone cannot tell `_Atomic(int)` from one. Null for text that does not
   * end in a parameter list after a result.
   */
  static ofFunctionType(type: string): IFunctionPointerSpelling | null {
    const text = type.trim();
    if (!text.endsWith(")")) return null;
    let depth = 0;
    for (let index = text.length - 1; index >= 0; index--) {
      if (text[index] === ")") depth++;
      if (text[index] === "(") depth--;
      if (depth === 0) {
        const result = text.slice(0, index).trim();
        return result === "" ? null : { result, parameters: text.slice(index) };
      }
    }
    return null;
  }

  /**
   * #2786: a C function's type, `R (P)`, as its header writes it, its
   * parameter list as written; null where its declarator nests and its own
   * list is not read
   */
  static ofCFunction(
    symbol: ICFunctionSymbol,
  ): IFunctionPointerSpelling | null {
    return symbol.parameterList === null
      ? null
      : { result: symbol.type, parameters: `(${symbol.parameterList})` };
  }

  /** The C type of a pointer to a function of this type, `R (*)(P)` */
  static pointerTo(type: IFunctionPointerSpelling): string {
    return `${type.result} (*)${type.parameters}`;
  }

  /**
   * Whether a parameter's declarator, the text after its type and its
   * pointers, declares a pointer to a function, `(*make)(void)`,
   * `(* const make)(void)` or `(*)(int)` with no name, and the parameter list
   * of the function it points to, as written (#1498): `(void)`. Null for
   * `(*rows)[4]`, which points to an array, `(**pp)(int)`, a pointer to a
   * pointer, and `f(void)`, a function
   */
  static declaratorParameters(declarator: string): string | null {
    const parts = FunctionPointerSpelling.partsOf(declarator);
    return parts !== null &&
      parts.result === "" &&
      ParenthesizedPointer.isOne(`*${parts.name}`)
      ? parts.parameters
      : null;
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
