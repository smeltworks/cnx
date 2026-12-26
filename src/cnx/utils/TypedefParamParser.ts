/**
 * TypedefParamParser - reads a C function type's text: its result, and its
 * parameter list, `(widget_t *, const rect_t *area, uint8_t *)`
 *
 * How C takes each parameter, its typedefs followed, is `CPointerParameter`'s
 * answer (`taking`), read from `parameterTypes`.
 */

import ArrayDimensionText from "./ArrayDimensionText";
import CTokenSource from "./CTokenSource";
import FunctionPointerSpelling from "./FunctionPointerSpelling";
import type IFunctionTypePart from "./types/IFunctionTypePart";
import C_IDENTIFIER from "./constants/C_IDENTIFIER";
import C_TYPE_QUALIFIERS from "./constants/C_TYPE_QUALIFIERS";

/**
 * C type keywords that can trail a multi-word type. A parameter name can never
 * be one of these, so a trailing word from this set belongs to the type.
 */
const TRAILING_TYPE_KEYWORDS = new Set([
  "int",
  "long",
  "short",
  "char",
  "float",
  "double",
  "signed",
  "unsigned",
]);

/** The keywords before a tag: `struct Dev` names the type `Dev` */
const TAG_KEYWORDS = new Set(["struct", "union", "enum"]);

class TypedefParamParser {
  /**
   * Extract content between matching parentheses, handling arbitrary nesting.
   * @param str - String starting with '('
   * @returns Content between outer parens, or null if no match
   */
  private static extractParenContent(str: string): string | null {
    if (!str.startsWith("(")) return null;
    const close = FunctionPointerSpelling.closing(str, 0);
    return close < 0 ? null : str.slice(1, close);
  }

  /**
   * A parameter list's parameters as written, split at its commas: none
   * inside brackets, `void (*cb)(int, int)` or a struct's body, and none
   * between a C++ template's arguments, `std::pair<int, int>`
   */
  static split(list: string): string[] {
    const code = CTokenSource.blankLiterals(list);
    const params: string[] = [];
    const open: string[] = [];
    let from = 0;
    for (let index = 0; index < code.length; index++) {
      if (code[index] === "," && open.length === 0) {
        params.push(list.slice(from, index).trim());
        from = index + 1;
      } else {
        TypedefParamParser.follow(code[index], open);
      }
    }
    const last = list.slice(from).trim();
    return last === "" ? params : [...params, last];
  }

  /**
   * Keep `open`, the brackets a text is inside, past its next character. A
   * `<` or `>` inside parentheses compares two values: `Row<(4 > 2)>`.
   */
  private static follow(char: string, open: string[]): void {
    const inTemplate = open.at(-1) === "<";
    if ("([{".includes(char)) open.push(char);
    else if (")]}".includes(char)) open.pop();
    else if (char === "<" && (inTemplate || open.length === 0)) open.push(char);
    else if (char === ">" && inTemplate) open.pop();
  }

  /**
   * #2774: the function type `result parameters` in one spelling,
   * `uint8_t(int32_t,const char*)`, its parameters as `parameterTypes`
   * reads them: `uint8_t` with `(int32_t code, const char *text)` is that
   * type, and with `(int32_t, char*)` another
   */
  static functionIdentity(result: string, parameters: string): string {
    const keys = TypedefParamParser.parameterTypes(parameters).map(
      (parameter) => parameter.key,
    );
    return `${TypedefParamParser.resultType(result).key}(${keys.join(",")})`;
  }

  /**
   * #2774, #2786: each parameter's type in a parameter list, `(int32_t code,
   * const char *text)`, as C tells function types apart (C11 6.7.6.3p15):
   * without its name, and without the qualifiers of the parameter itself,
   * which take no part; what a pointer points to keeps its own. An array is
   * the pointer to its element C adjusts it to (6.7.6.3p7), `int32_t
   * values[2]` an `int32_t*`, and keeps its sizes after the first; so is a
   * pointer to an array, `int32_t (*rows)[4]`. `(void)` and `()` declare
   * none (`isUnprototyped` tells them apart). A parameter whose declarator
   * cnx reads no type from, a pointer to a function, keeps its text.
   */
  static parameterTypes(parameters: string): IFunctionTypePart[] {
    const list = TypedefParamParser.extractParenContent(parameters.trim());
    if (list === null || ["", "void"].includes(list.trim())) return [];
    return TypedefParamParser.split(list).map((parameter) =>
      TypedefParamParser.parameterPart(parameter),
    );
  }

  /** #2774: a function's result, read as `parameterTypes` reads a parameter */
  static resultType(result: string): IFunctionTypePart {
    return /[[(]/.test(result)
      ? TypedefParamParser.unreadPart(result)
      : TypedefParamParser.plainPart(
          TypedefParamParser.typeKey(result, false),
          [],
        );
  }

  /** Whether a parameter list is C's `()`, which declares no prototype */
  static isUnprototyped(parameters: string): boolean {
    const list = TypedefParamParser.extractParenContent(parameters.trim());
    return list?.trim() === "";
  }

  /**
   * A part as C writes a type with no name, for a message: `void (*)(void)`,
   * and an array's rows under the pointer C adjusts it to, `const char (*)[8]`.
   * Its own qualifiers stay, since an array typedef's are its elements'.
   */
  static spelled(part: IFunctionTypePart): string {
    if (part.isFunctionPointer) {
      const declarator = part.key.indexOf("(");
      const parameters = part.key.indexOf(")", declarator) + 1;
      return `${part.key.slice(0, declarator).trimEnd()} (*)${part.key.slice(parameters)}`;
    }
    const type = (part.type ?? part.key).replaceAll("*const", "* const");
    return part.rows.length === 0
      ? `${part.isConst ? "const " : ""}${part.isVolatile ? "volatile " : ""}${type}`
      : `${type.slice(0, -1)} (*)${TypedefParamParser.sizes(part.rows)}`;
  }

  /** One parameter of a list, as `parameterTypes` reads it */
  private static parameterPart(text: string): IFunctionTypePart {
    const open = text.search(/[[(]/);
    if (open < 0) {
      const type = TypedefParamParser.typeKey(text, true);
      return TypedefParamParser.plainPart(
        type,
        type.includes("*") ? [] : TypedefParamParser.tokens(text),
      );
    }
    // `const uint8_t grid[4][8]` is a `const uint8_t (*)[8]`
    if (text[open] === "[") {
      return TypedefParamParser.arrayPart(
        text.slice(0, open),
        ArrayDimensionText.parseC(text.slice(open)).slice(1),
      );
    }
    // `const uint8_t (*rows)[8]` is that type, with no name to drop
    const rows = ArrayDimensionText.ofPointerToArray(text.slice(open));
    return rows === null
      ? TypedefParamParser.unreadPart(text)
      : TypedefParamParser.arrayPart(text.slice(0, open), rows);
  }

  /** A part no array or function declares, `own` the words of its own type */
  private static plainPart(
    type: string,
    own: readonly string[],
  ): IFunctionTypePart {
    return {
      key: type,
      type,
      rows: [],
      isArray: false,
      isConst: own.includes("const"),
      isVolatile: own.includes("volatile"),
      isFunctionPointer: false,
    };
  }

  /** A pointer to an array's element, the sizes after its first kept */
  private static arrayPart(
    element: string,
    rows: ReadonlyArray<number | string>,
  ): IFunctionTypePart {
    const unnamed = TypedefParamParser.withoutName(
      TypedefParamParser.tokens(element),
    );
    // The element's qualifiers are what the pointer points to, so they stay
    const type = TypedefParamParser.levelsKey([...unnamed, "*"]);
    return {
      key: `${type}${TypedefParamParser.sizes(rows)}`,
      type,
      rows,
      isArray: true,
      isConst: false,
      isVolatile: false,
      isFunctionPointer: false,
    };
  }

  private static sizes(rows: ReadonlyArray<number | string>): string {
    return rows.map((size) => `[${String(size).trim()}]`).join("");
  }

  /** A declarator cnx reads no type from: its text, its spaces in one form */
  private static unreadPart(text: string): IFunctionTypePart {
    // Split on `*` rather than matched with /\s*\*\s*/g, which splits a
    // run of spaces between its two quantifiers (SonarCloud S8786)
    const key = text
      .split("*")
      .map((part) => part.trim())
      .join("*")
      .replaceAll(/\s+/g, " ")
      .trim();
    return {
      key,
      type: null,
      rows: [],
      isArray: false,
      isConst: false,
      isVolatile: false,
      isFunctionPointer:
        FunctionPointerSpelling.declaratorParameters(
          text.slice(text.indexOf("(")),
        ) !== null,
    };
  }

  /**
   * A C type's words, `*`s and `&`s in one spelling: a `struct`, `union` or
   * `enum` keyword dropped, the qualifiers of each pointer level in one
   * order, and those of the outermost level dropped. A `named` parameter's
   * name is dropped too.
   */
  private static typeKey(text: string, named: boolean): string {
    const tokens = TypedefParamParser.tokens(text);
    return TypedefParamParser.levelsKey(
      named ? TypedefParamParser.withoutName(tokens) : tokens,
    );
  }

  static tokens(text: string): string[] {
    return text
      .replaceAll("*", " * ")
      .replaceAll("&", " & ")
      .split(/\s+/)
      .filter(Boolean);
  }

  /**
   * Words split into levels at each `*` and `&` (a C++ reference, whose
   * referred type's `const` is its own), each level's qualifiers in one
   * order, and the outermost level's dropped: they are the parameter's own
   */
  private static levelsKey(tokens: readonly string[]): string {
    const levels: string[][] = [[]];
    const operators: string[] = [];
    for (const token of tokens) {
      if (token === "*" || token === "&") {
        operators.push(token);
        levels.push([]);
      } else if (!TAG_KEYWORDS.has(token)) {
        levels[levels.length - 1].push(token);
      }
    }
    levels[levels.length - 1] = levels[levels.length - 1].filter(
      (token) => !C_TYPE_QUALIFIERS.has(token),
    );
    return levels
      .map((level, index) => {
        const qualifiers = level.filter((token) =>
          C_TYPE_QUALIFIERS.has(token),
        );
        const words = level.filter((token) => !C_TYPE_QUALIFIERS.has(token));
        const spelled = [
          ...qualifiers.sort((a, b) => a.localeCompare(b)),
          ...words,
        ].join(" ");
        return `${spelled}${operators[index] ?? ""}`;
      })
      .join("");
  }

  /**
   * A parameter's words without its name: the identifier after its type, so
   * not a type keyword, nor a tag after its `struct`, nor a type after no
   * other word than qualifiers (`const Dev`).
   */
  static withoutName(tokens: readonly string[]): readonly string[] {
    const last = tokens.at(-1) ?? "";
    const before = tokens.slice(0, -1);
    if (
      !C_IDENTIFIER.test(last) ||
      C_TYPE_QUALIFIERS.has(last) ||
      TRAILING_TYPE_KEYWORDS.has(last) ||
      TAG_KEYWORDS.has(before.at(-1) ?? "")
    ) {
      return tokens;
    }
    const typed = before.some(
      (token) =>
        token !== "*" && token !== "&" && !C_TYPE_QUALIFIERS.has(token),
    );
    return typed ? before : tokens;
  }
}

export default TypedefParamParser;
