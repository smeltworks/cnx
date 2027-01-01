import FunctionPointerSpelling from "./FunctionPointerSpelling";
import ParenthesizedPointer from "./ParenthesizedPointer";
import TypedefParamParser from "./TypedefParamParser";
import C_TYPE_QUALIFIERS from "./constants/C_TYPE_QUALIFIERS";

/**
 * ADR-029: one parameter of a C parameter list, declared under a name cnx
 * gives it. A function cnx writes in the type a place takes declares each
 * parameter the place's list does, as that list writes it, and a list names
 * some, all or none of its parameters: `(const uint8_t bytes[4], const
 * char*, void (*)(void))`.
 */
class NamedParameter {
  /**
   * `written` declared as `name`, in place of its own name where it has one:
   * `const char* name`, `const uint8_t name[4]`, `void (*name)(void)`,
   * `int32_t (*name)[4]`. Null for a parameter cnx finds no one place for a
   * name in: C's `...`, and a declarator whose parentheses hold more than
   * one pointer, `void (**name)(void)` or `void (*(*name)(int))(char)`.
   */
  static of(written: string, name: string): string | null {
    if (written.trim() === "...") return null;
    const open = written.search(/[[(]/);
    if (open < 0) return `${NamedParameter.typeOf(written)} ${name}`;
    if (written[open] === "[") {
      return `${NamedParameter.typeOf(written.slice(0, open))} ${name}${written.slice(open)}`;
    }
    const close = FunctionPointerSpelling.closing(written, open);
    const held = written.slice(open + 1, close);
    if (close < 0 || !ParenthesizedPointer.isOne(held)) return null;
    const qualifiers = TypedefParamParser.tokens(held).filter((word) =>
      C_TYPE_QUALIFIERS.has(word),
    );
    const pointer = ["*", ...qualifiers, name].join(" ").replace("* ", "*");
    return `${written.slice(0, open).trimEnd()} (${pointer})${written.slice(close + 1)}`;
  }

  /**
   * The type a parameter with no brackets is written with, its own name
   * dropped and each `*` beside the word before it: `struct Dev* const` for
   * `struct Dev * const dev`
   */
  private static typeOf(written: string): string {
    return TypedefParamParser.withoutName(TypedefParamParser.tokens(written))
      .join(" ")
      .replaceAll(" *", "*")
      .replaceAll(" &", "&");
  }
}

export default NamedParameter;
