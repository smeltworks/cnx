/**
 * TypedefParamParser - Parses C function pointer typedef signatures
 *
 * Extracts parameter types from typedef strings like:
 *   "void (*)(widget_t *, const rect_t *, uint8_t *)"
 *   "void (*)(Point p)"
 *
 * Used by Issue #895 to determine if callback params should be pointers or values.
 */

import ArrayDimensionText from "./ArrayDimensionText";
import FunctionPointerSpelling from "./FunctionPointerSpelling";
import type IFunctionTypePart from "./types/IFunctionTypePart";
import C_IDENTIFIER from "./constants/C_IDENTIFIER";
import C_TYPE_QUALIFIERS from "./constants/C_TYPE_QUALIFIERS";
/**
 * Parsed parameter info from a typedef.
 */
interface ITypedefParam {
  /** Full type string (e.g., "widget_t *", "const rect_t *", "uint8_t *") */
  type: string;
  /** Whether this is a pointer type */
  isPointer: boolean;
  /** Whether that pointer is one to a function: `uint32_t (*source)(void)` */
  isFunctionPointer: boolean;
  /** Whether this, or what a pointer points to, has a const qualifier */
  isConst: boolean;
  /** Base type without pointer/const (e.g., "widget_t", "rect_t", "uint8_t") */
  baseType: string;
}

/**
 * Parse result for a typedef signature.
 */
interface ITypedefParseResult {
  /** Return type */
  returnType: string;
  /** Parsed parameters */
  params: ITypedefParam[];
  /** Declared `()`: C takes any arguments, where `(void)` takes none */
  isUnprototyped?: boolean;
}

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

/**
 * Drop a trailing space-separated parameter name, as /\s+\w+$/ did -- except
 * for a trailing type keyword, which belongs to the type (#1189).
 *
 * Scanned from the end rather than matched, avoiding the super-linear
 * backtracking of /\s+\w+$/ (S8786).
 *
 * The word-character check is load-bearing: \w+ does not match a final token
 * containing anything else, so "int (fn)(void)" -- what a function-pointer
 * parameter looks like once the stars are stripped -- is left alone. Cutting
 * at the last space unconditionally would reduce it to "int".
 */
function stripTrailingIdentifier(text: string): string {
  let start = text.length;
  while (start > 0 && /\w/.test(text[start - 1])) {
    start -= 1;
  }
  if (start === text.length) {
    return text; // no trailing identifier
  }
  // Issue #1189: an unnamed multi-word type ends in a type keyword, not a
  // parameter name -- `unsigned int` must not become `unsigned`.
  if (TRAILING_TYPE_KEYWORDS.has(text.slice(start))) {
    return text;
  }

  // Consume the whole whitespace run, not just the last space. The caller
  // normalizes runs to a single space today, but depending on that would make
  // this correct only by coincidence.
  let cut = start;
  while (cut > 0 && /\s/.test(text[cut - 1])) {
    cut -= 1;
  }
  return cut === start ? text : text.slice(0, cut);
}

class TypedefParamParser {
  /**
   * Parse a function pointer typedef type string.
   *
   * @param typedefType - The type string, e.g., "void (*)(widget_t *, const rect_t *, uint8_t *)"
   * @returns Parsed result with return type and parameters, or null if parsing fails
   */
  static parse(typedefType: string): ITypedefParseResult | null {
    // "return_type (*)(param1, param2, ...)", read as every reader reads it
    const pointer = FunctionPointerSpelling.of(typedefType);
    if (pointer === null) {
      return null;
    }
    const returnType = pointer.result;

    // Extract params by finding the matching closing paren
    const paramsStr = TypedefParamParser.extractParenContent(
      pointer.parameters,
    );
    if (paramsStr === null) {
      return null;
    }

    // Handle void or empty params
    if (!paramsStr || paramsStr === "void") {
      return { returnType, params: [], isUnprototyped: !paramsStr };
    }

    // Split by comma, handling nested parentheses
    const paramStrings = TypedefParamParser.splitParams(paramsStr);
    const params = paramStrings.map((p) => TypedefParamParser.parseParam(p));

    return { returnType, params };
  }

  /**
   * Extract content between matching parentheses, handling arbitrary nesting.
   * @param str - String starting with '('
   * @returns Content between outer parens, or null if no match
   */
  private static extractParenContent(str: string): string | null {
    if (!str.startsWith("(")) {
      return null;
    }

    let depth = 0;
    for (let i = 0; i < str.length; i++) {
      if (str[i] === "(") {
        depth++;
      } else if (str[i] === ")") {
        depth--;
        if (depth === 0) {
          // Found matching close paren - return content between
          return str.substring(1, i);
        }
      }
    }

    // No matching close paren found
    return null;
  }

  /**
   * Split parameter string by commas, respecting nested parentheses.
   */
  private static splitParams(paramsStr: string): string[] {
    const params: string[] = [];
    let current = "";
    let depth = 0;

    for (const char of paramsStr) {
      if (char === "(") {
        depth++;
        current += char;
      } else if (char === ")") {
        depth--;
        current += char;
      } else if (char === "," && depth === 0) {
        params.push(current.trim());
        current = "";
      } else {
        current += char;
      }
    }

    if (current.trim()) {
      params.push(current.trim());
    }

    return params;
  }

  /**
   * Parse a single parameter type string.
   */
  private static parseParam(paramStr: string): ITypedefParam {
    const trimmed = paramStr.trim();

    // Check for pointer
    const isPointer = trimmed.includes("*");
    const part = TypedefParamParser.parameterPart(trimmed);

    // The recorders keep a parameter's words apart (`const rect_t*`), so
    // `constraint_t` is not const (#2063). A pointer's const is that of what it
    // points to, the level before its last `*`, an array read as the pointer C
    // adjusts it to: `uint8_t* const buf` points to writable bytes (#2348
    // review), `Dev* const* devs` and `Dev* const devs[2]` to const pointers.
    const isConst = /\bconst\b/.test(
      isPointer ? ((part.type ?? trimmed).split("*").at(-2) ?? "") : trimmed,
    );

    // Extract base type (remove const, *, and param name if present)
    let baseType = trimmed
      .replaceAll(/\bconst\b/g, "") // Remove const (with word boundary)
      .replaceAll("*", " ") // Remove pointers: `rect_t*area` is two words
      .replaceAll(/\s+/g, " ") // Normalize whitespace
      .trim();

    // Remove trailing param name if present (e.g., "rect_t area" -> "rect_t")
    // Only remove if there are multiple words (space-separated)
    if (baseType.includes(" ")) {
      baseType = stripTrailingIdentifier(baseType);
    }

    // Handle struct keyword
    if (baseType.startsWith("struct ")) {
      baseType = baseType.substring(7);
    }

    return {
      type: trimmed,
      isPointer,
      isFunctionPointer: part.isFunctionPointer,
      isConst,
      baseType,
    };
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
    return TypedefParamParser.splitParams(list).map((parameter) =>
      TypedefParamParser.parameterPart(parameter),
    );
  }

  /** #2774: a function's result, read as `parameterTypes` reads a parameter */
  static resultType(result: string): IFunctionTypePart {
    return /[[(]/.test(result)
      ? TypedefParamParser.unreadPart(result)
      : TypedefParamParser.plainPart(TypedefParamParser.typeKey(result, false));
  }

  /** Whether a parameter list is C's `()`, which declares no prototype */
  static isUnprototyped(parameters: string): boolean {
    const list = TypedefParamParser.extractParenContent(parameters.trim());
    return list?.trim() === "";
  }

  /**
   * A part as C writes a type with no name, for a message: `void (*)(void)`,
   * and an array's rows under the pointer C adjusts it to, `const char (*)[8]`
   */
  static spelled(part: IFunctionTypePart): string {
    if (part.isFunctionPointer) {
      const declarator = part.key.indexOf("(");
      const parameters = part.key.indexOf(")", declarator) + 1;
      return `${part.key.slice(0, declarator).trimEnd()} (*)${part.key.slice(parameters)}`;
    }
    const type = (part.type ?? part.key).replaceAll("*const", "* const");
    return part.rows.length === 0
      ? type
      : `${type.slice(0, -1)} (*)${TypedefParamParser.sizes(part.rows)}`;
  }

  /** One parameter of a list, as `parameterTypes` reads it */
  private static parameterPart(text: string): IFunctionTypePart {
    const open = text.search(/[[(]/);
    if (open < 0) {
      return TypedefParamParser.plainPart(
        TypedefParamParser.typeKey(text, true),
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

  private static plainPart(type: string): IFunctionTypePart {
    return {
      key: type,
      type,
      rows: [],
      isArray: false,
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

  private static tokens(text: string): string[] {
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
  private static withoutName(tokens: readonly string[]): readonly string[] {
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

  /**
   * Get the parameter info at a given index, or null if not found.
   */
  private static getParamAt(
    typedefType: string,
    paramIndex: number,
  ): ITypedefParam | null {
    const parsed = TypedefParamParser.parse(typedefType);
    if (!parsed || paramIndex >= parsed.params.length) {
      return null;
    }
    return parsed.params[paramIndex];
  }

  /**
   * Does the typedef DECLARE this parameter as a pointer?
   *
   * #1450: a fact read off a parsed typedef, not a choice -- which is why the
   * name is `isParamPointer` and not `shouldBePointer`. The old spelling read as
   * a decision the render pass was making, and the whole point of the box-4 scan
   * is that a `needs`/`should` name is where a decision hides. This one answers
   * from the C header's own text; nothing here elects anything.
   *
   * @param typedefType - The typedef type string
   * @param paramIndex - The parameter index (0-based)
   * @returns true for a pointer, false for a value, null when the typedef is
   *   silent -- tri-state, because "the typedef does not say" is not "no". It
   *   is silent for a pointer to a function: that pointer is the value, however
   *   the parameter spells it, and it points to no object to be const (#1609)
   */
  static isParamPointer(
    typedefType: string,
    paramIndex: number,
  ): boolean | null {
    const param = TypedefParamParser.getParamAt(typedefType, paramIndex);
    return param === null || param.isFunctionPointer ? null : param.isPointer;
  }

  /**
   * Does the typedef DECLARE this parameter const?
   *
   * The `const` counterpart of `isParamPointer`, and a fact for the same
   * reason -- see its note on the rename.
   *
   * @param typedefType - The typedef type string
   * @param paramIndex - The parameter index (0-based)
   * @returns true for const, false otherwise, null when the typedef is silent
   */
  static isParamConst(typedefType: string, paramIndex: number): boolean | null {
    return (
      TypedefParamParser.getParamAt(typedefType, paramIndex)?.isConst ?? null
    );
  }
}

export default TypedefParamParser;
