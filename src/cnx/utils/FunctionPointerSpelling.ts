import type ICFunctionSymbol from "../types/symbols/c/ICFunctionSymbol";
import type IFunctionPointerSpelling from "./types/IFunctionPointerSpelling";
import CTokenSource from "./CTokenSource";
import ParenthesizedPointer from "./ParenthesizedPointer";

/** A C declarator of a pointer to a function, `R (*name)(P)`, in its parts */
interface IDeclaratorParts {
  readonly result: string;
  readonly name: string;
  readonly parameters: string;
}

const OPENING = "([{";
const CLOSING = ")]}";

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
    // `(*)(int)` and `(*(*)(int))(char)` name no type the result begins with
    if (parts === null || parts.name !== "" || /^(?:\(|$)/.test(parts.result)) {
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
    const code = CTokenSource.blankLiterals(text);
    let depth = 0;
    for (let index = code.length - 1; index >= 0; index--) {
      if (code[index] === ")") depth++;
      if (code[index] === "(") depth--;
      if (depth === 0) {
        const result = text.slice(0, index).trim();
        return result === "" ? null : { result, parameters: text.slice(index) };
      }
    }
    return null;
  }

  /**
   * #2786: a C function's type, `R (P)`, as its header writes it, its
   * parameter list as written; null where the header's parser could not read
   * all of the list
   */
  static ofCFunction(
    symbol: ICFunctionSymbol,
  ): IFunctionPointerSpelling | null {
    return symbol.parameterList === null
      ? null
      : {
          result: symbol.qualifiedType ?? symbol.type,
          parameters: `(${symbol.parameterList})`,
        };
  }

  /**
   * The C type of a pointer to a function of this type, `R (*)(P)`. It stands
   * where a name of type `R` would: a pointer to a function that takes `P`
   * and returns a `void (*)(char)` is a `void (*(*)(P))(char)`.
   */
  static pointerTo(type: IFunctionPointerSpelling): string {
    return FunctionPointerSpelling.declared(
      type.result,
      `(*)${type.parameters}`,
    );
  }

  /**
   * A declarator of type `type`, standing where a name of that type would:
   * `uint32_t tick(void)` for `tick(void)` of type `uint32_t`, and
   * `void (*tick(void))(char)` for one of type `void (*)(char)`
   */
  static declared(type: string, declarator: string): string {
    const place = FunctionPointerSpelling.namePlace(type);
    return place === null
      ? `${type} ${declarator}`
      : type.slice(0, place) + declarator + type.slice(place);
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
   * that spells no pointer to a function. In `void (*(*name)(P))(char)` the
   * list beside the name is the pointer's, and what stands around it is its
   * result, `void (*)(char)`.
   */
  private static partsOf(text: string): IDeclaratorParts | null {
    const declarator = FunctionPointerSpelling.declaratorIn(text);
    if (declarator === null) return null;
    const before = text.slice(0, declarator.open);
    const held = text.slice(declarator.open + 1, declarator.close).trim();
    const after = text.slice(declarator.close + 1).trim();
    const inner = FunctionPointerSpelling.partsOf(held);
    if (inner !== null) {
      return /^[([]/.test(after)
        ? { ...inner, result: `${before}(${inner.result})${after}`.trim() }
        : null;
    }
    if (
      !after.startsWith("(") ||
      FunctionPointerSpelling.closing(after, 0) !== after.length - 1
    ) {
      return null;
    }
    return {
      result: before.trim(),
      name: held.slice(1).trim(),
      parameters: after,
    };
  }

  /**
   * Where a name of this type would stand, `void (*HERE)(char)`; null for a
   * type a name follows
   */
  private static namePlace(type: string): number | null {
    const declarator = FunctionPointerSpelling.declaratorIn(type);
    if (declarator === null) return null;
    const { open, close } = declarator;
    const inner = FunctionPointerSpelling.namePlace(
      type.slice(open + 1, close),
    );
    return inner === null ? close : open + 1 + inner;
  }

  /**
   * The parentheses of a type's pointer declarator, `(*...)`: the first that
   * hold a `*` first and stand in no other brackets. A `*` before them is the
   * result's, `char* (*)(void)` (#2543), and one inside other brackets a
   * parameter's or a member's, `void (int (*)(int))`.
   */
  private static declaratorIn(
    text: string,
  ): { readonly open: number; readonly close: number } | null {
    let index = 0;
    while (index < text.length) {
      if (!OPENING.includes(text[index])) {
        index += 1;
        continue;
      }
      const close = FunctionPointerSpelling.closing(text, index);
      if (close < 0) return null;
      const holdsPointer = text
        .slice(index + 1)
        .trimStart()
        .startsWith("*");
      if (text[index] === "(" && holdsPointer) return { open: index, close };
      index = close + 1;
    }
    return null;
  }

  /** Where the bracket at `open` of a C text closes, or -1 */
  static closing(text: string, open: number): number {
    const code = CTokenSource.blankLiterals(text);
    let depth = 0;
    for (let index = open; index < code.length; index++) {
      if (OPENING.includes(code[index])) depth++;
      if (CLOSING.includes(code[index])) depth--;
      if (depth === 0) return index;
    }
    return -1;
  }
}

export default FunctionPointerSpelling;
