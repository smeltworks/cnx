import type TJsonPositions from "./types/TJsonPositions";

/** The characters JSON reads as white space between tokens */
const SPACE = new Set([" ", "\t", "\n", "\r"]);

/** The characters a backslash escapes in a JSON string, `u` aside */
const ESCAPED = new Set(['"', "\\", "/", "b", "f", "n", "r", "t"]);

/** A JSON number, from where it starts */
const NUMBER = /-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/y;

/** Four hexadecimal digits, the code of a `\u` escape */
const UNICODE = /[0-9a-fA-F]{4}/y;

/**
 * How deep values may nest. A compile database nests three deep; the limit
 * keeps a file written to be deeper from exhausting the reader's stack.
 */
const DEEPEST = 256;

/** The words JSON writes as values */
const WORDS = ["true", "false", "null"];

/**
 * ADR-010: where a JSON text goes wrong, and where each element of its
 * outer array starts, so an error can name a line of the file a person
 * wrote. `JSON.parse` says neither in words that stay the same from one
 * version of Node to the next. The text is read as RFC 8259 writes it, no
 * more leniently than `JSON.parse` reads it.
 */
class JsonPositions {
  /** Where the read stopped on a fault, or null */
  private fault: { offset: number; what: string } | null = null;

  private offset = 0;

  /** How many arrays and objects enclose the value being read */
  private depth = 0;

  private constructor(private readonly text: string) {}

  /** Where `text` goes wrong, or where each element of its outer array starts */
  static of(text: string): TJsonPositions {
    const reader = new JsonPositions(text);
    const elements = reader.document();
    if (reader.fault !== null) {
      return { kind: "fault", ...reader.fault };
    }
    return { kind: "read", elements };
  }

  /** 1-based line and 0-based column of `offset` in `text` */
  static lineAndColumn(
    text: string,
    offset: number,
  ): { line: number; column: number } {
    const before = text.slice(0, offset);
    const lineStart = before.lastIndexOf("\n") + 1;
    return {
      line: before.split("\n").length,
      column: offset - lineStart,
    };
  }

  /** The whole text: one value, the starts of its elements when it is an array */
  private document(): number[] | null {
    this.skipSpace();
    const elements = this.text[this.offset] === "[" ? this.array() : null;
    if (elements === null) this.value();
    this.skipSpace();
    if (this.fault === null && this.offset < this.text.length) {
      this.fail("text after the end of its value");
    }
    return elements;
  }

  /** One value of any kind, white space before it read */
  private value(): void {
    this.skipSpace();
    const next = this.text[this.offset];
    if (next === undefined) {
      this.fail("the file ends where a value should be");
    } else if (next === "{" || next === "[") {
      this.nested(next);
    } else if (next === '"') {
      this.string();
    } else {
      this.scalar(next);
    }
  }

  /** An array or an object, unless it nests deeper than `DEEPEST` */
  private nested(open: string): void {
    if (this.depth >= DEEPEST) {
      this.fail(`values nested more than ${DEEPEST} deep`);
      return;
    }
    this.depth++;
    if (open === "{") this.object();
    else this.array();
    this.depth--;
  }

  /** A number, `true`, `false` or `null` */
  private scalar(next: string): void {
    const word = WORDS.find((candidate) =>
      this.text.startsWith(candidate, this.offset),
    );
    if (word !== undefined) {
      this.offset += word.length;
      return;
    }
    NUMBER.lastIndex = this.offset;
    const number = NUMBER.exec(this.text);
    if (number === null || number[0] === "-") {
      this.fail(JsonPositions.unexpected(next));
      return;
    }
    this.offset += number[0].length;
  }

  /** An array, `[` next; the offset where each of its elements starts */
  private array(): number[] {
    const starts: number[] = [];
    this.offset++;
    this.skipSpace();
    if (this.text[this.offset] === "]") {
      this.offset++;
      return starts;
    }
    while (this.fault === null) {
      this.skipSpace();
      starts.push(this.offset);
      this.value();
      if (!this.separator("]")) break;
    }
    return starts;
  }

  /** An object, `{` next */
  private object(): void {
    this.offset++;
    this.skipSpace();
    if (this.text[this.offset] === "}") {
      this.offset++;
      return;
    }
    while (this.fault === null) {
      this.member();
      if (!this.separator("}")) break;
    }
  }

  /** One member of an object: a name in double quotes, `:` and a value */
  private member(): void {
    this.skipSpace();
    if (this.text[this.offset] !== '"') {
      this.failAtEndOr("a property name that is not in double quotes");
      return;
    }
    this.string();
    this.skipSpace();
    if (this.fault !== null) return;
    if (this.text[this.offset] !== ":") {
      this.failAtEndOr("a missing ':' after a property name");
      return;
    }
    this.offset++;
    this.value();
  }

  /**
   * After an element or a member: true at `,` and another to read, false at
   * `close`, which it reads, or at a fault
   */
  private separator(close: string): boolean {
    if (this.fault !== null) return false;
    this.skipSpace();
    const next = this.text[this.offset];
    if (next === close) {
      this.offset++;
      return false;
    }
    if (next !== ",") {
      this.failAtEndOr(`a missing ',' before ${JsonPositions.named(next)}`);
      return false;
    }
    const comma = this.offset;
    this.offset++;
    this.skipSpace();
    if (this.text[this.offset] === close) {
      this.offset = comma;
      this.fail(`a trailing comma before '${close}'`);
      return false;
    }
    return true;
  }

  /** A string, `"` next */
  private string(): void {
    const start = this.offset;
    this.offset++;
    while (this.fault === null) {
      const next = this.text[this.offset];
      if (next === undefined) {
        this.offset = start;
        this.fail("a string that is never closed");
      } else if (next === '"') {
        this.offset++;
        return;
      } else if (next === "\\") {
        this.escape();
      } else if (next < " ") {
        this.fail("a control character, such as a line break, in a string");
      } else {
        this.offset++;
      }
    }
  }

  /** A backslash and what it escapes */
  private escape(): void {
    const escaped = this.text[this.offset + 1];
    if (escaped === "u") {
      UNICODE.lastIndex = this.offset + 2;
      if (UNICODE.test(this.text)) {
        this.offset += 6;
        return;
      }
    } else if (escaped !== undefined && ESCAPED.has(escaped)) {
      this.offset += 2;
      return;
    }
    this.fail(`an escape JSON does not have: '\\${escaped ?? ""}'`);
  }

  private skipSpace(): void {
    while (SPACE.has(this.text[this.offset] ?? "")) this.offset++;
  }

  /** `what`, or that the file ends, when it does here */
  private failAtEndOr(what: string): void {
    this.fail(
      this.offset >= this.text.length
        ? "the file ends before its value is complete"
        : what,
    );
  }

  private fail(what: string): void {
    this.fault ??= { offset: this.offset, what };
  }

  private static unexpected(character: string): string {
    return `an unexpected ${JsonPositions.named(character)}`;
  }

  private static named(character: string | undefined): string {
    return character === undefined ? "the end of the file" : `'${character}'`;
  }
}

export default JsonPositions;
