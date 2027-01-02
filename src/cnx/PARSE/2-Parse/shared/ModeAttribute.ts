import type { ParserRuleContext } from "antlr4ng";

/** Where an attribute list opens: `__attribute__((` */
const ATTRIBUTE_LIST = /\b__attribute(?:__)?\s*\(\s*\(/g;

/** A struct's, union's or enum's body that holds no other */
const INNERMOST_BODY = /\{[^{}]*\}/g;

/** GCC's two spellings of the attribute */
const MODE_WORDS: ReadonlySet<string> = new Set(["mode", "__mode__"]);

/**
 * GCC's `mode` attribute on a header's declaration. The compiler gives what
 * is declared the type of the mode's width, whatever type the specifiers
 * spell: `typedef unsigned int uint8_t __attribute__((__mode__(__QI__)));` is
 * one byte wide, and avr-libc declares every `<stdint.h>` name so. A reader
 * of the specifiers alone took each of them for `unsigned int` or `int`, and
 * so for one type.
 */
class ModeAttribute {
  /**
   * Whether `declaration` is written with the attribute, among its
   * specifiers or behind a declarator. One inside the braces of a struct the
   * declaration defines is a member's, and not the declaration's.
   */
  static standsOn(declaration: ParserRuleContext): boolean {
    const { start, stop } = declaration;
    // The C++ grammar has no rule for an attribute, so its tokens are hidden
    // from the parser and only the source text holds them
    const written =
      start?.inputStream && stop
        ? start.inputStream.getTextFromRange(start.start, stop.stop)
        : declaration.getText();
    return ModeAttribute.isWrittenIn(written);
  }

  /** Whether a declaration's text names the attribute outside any braces */
  static isWrittenIn(written: string): boolean {
    const own = ModeAttribute.outsideBraces(written);
    return [...own.matchAll(ATTRIBUTE_LIST)].some((list) =>
      ModeAttribute.listsMode(own.slice(list.index + list[0].length)),
    );
  }

  /** A declaration's text without the bodies its braces hold */
  private static outsideBraces(written: string): string {
    const own = written.replaceAll(INNERMOST_BODY, " ");
    return own === written ? own : ModeAttribute.outsideBraces(own);
  }

  /**
   * Whether an attribute list names `mode` among its own attributes, `text`
   * starting behind the list's `((`. A word inside an attribute's brackets
   * is its operand, as in `aligned(mode)`.
   */
  private static listsMode(text: string): boolean {
    let depth = 0;
    for (const [word] of text.matchAll(/[()]|\w+/g)) {
      if (word === "(") {
        depth++;
      } else if (word === ")") {
        if (depth === 0) return false;
        depth--;
      } else if (depth === 0 && MODE_WORDS.has(word)) {
        return true;
      }
    }
    return false;
  }
}

export default ModeAttribute;
