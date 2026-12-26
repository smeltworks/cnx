import type ICppParameterInfo from "../types/symbols/cpp/ICppParameterInfo";
import CTokenSource from "./CTokenSource";
import FunctionPointerSpelling from "./FunctionPointerSpelling";
import ParameterDeclarator from "./ParameterDeclarator";
import PointerLevels from "./PointerLevels";
import TypedefParamParser from "./TypedefParamParser";
import C_TYPE_QUALIFIERS from "./constants/C_TYPE_QUALIFIERS";

/** The words before a tag that C's and C++'s lowering both leave out */
const CLASS_KEYWORDS: ReadonlySet<string> = new Set([
  "struct",
  "union",
  "class",
]);

/** A parameter's text in the parts its header's tree has it in */
interface IParameterParts {
  /** The words of its type, qualifiers among them */
  readonly specifiers: readonly string[];
  /** The `*`s and `&`s before its name, outermost first */
  readonly operators: readonly string[];
  /** The qualifiers after each `*`, as `PointerLevels` reads them */
  readonly levels: ReadonlyArray<readonly string[]>;
  readonly name: string;
  /** What follows the pointers, `bytes[8]` or `(*done)(uint32_t code)` */
  readonly direct: string;
}

/**
 * A parameter of the function a C function pointer points to, read from the
 * text of the pointer's type, `uint32_t (*)(uint8_t bytes[8])`.
 *
 * It records what 1.2 and 1.3 record of a header function's own parameter: an
 * array is one, with its sizes, `const` stands apart, and a pointer to a
 * function or to rows is marked as one. So the rules that judge an argument
 * ask one question of a call, whether it names the function or goes through a
 * pointer to it.
 */
class HeaderParameterText {
  /** The parameters `(uint8_t bytes[8], ...)` declares, its `...` left out */
  static listOf(list: string): ICppParameterInfo[] {
    const text = list.trim();
    const close = FunctionPointerSpelling.closing(text, 0);
    return TypedefParamParser.split(text.slice(1, close))
      .filter((parameter) => parameter !== "..." && parameter !== "void")
      .map((parameter) => HeaderParameterText.of(parameter));
  }

  private static of(text: string): ICppParameterInfo {
    const { specifiers, operators, levels, name, direct } =
      HeaderParameterText.partsOf(text);
    const isConst = specifiers.includes("const");
    const isReference = operators.some((operator) => operator === "&");
    const referencesConst =
      levels.length === 0 ? isConst : PointerLevels.endInConst(levels);
    return {
      name,
      type: PointerLevels.typeOf(
        HeaderParameterText.typeName(specifiers),
        levels,
      ),
      isConst,
      isArray: ParameterDeclarator.isArray(direct),
      ...ParameterDeclarator.extras(
        specifiers.includes("volatile"),
        direct,
        levels,
      ),
      ...(isReference && { isReference }),
      ...(isReference && referencesConst && { referencesConst: true }),
    };
  }

  /** A type's words without its qualifiers, a struct by its tag alone */
  private static typeName(specifiers: readonly string[]): string {
    return specifiers
      .filter(
        (word) => !C_TYPE_QUALIFIERS.has(word) && !CLASS_KEYWORDS.has(word),
      )
      .join(" ");
  }

  private static partsOf(text: string): IParameterParts {
    const bracket = CTokenSource.blankLiterals(text).search(/[[(]/);
    const head = bracket < 0 ? text : text.slice(0, bracket);
    const words = TypedefParamParser.tokens(head);
    const after = bracket < 0 ? "" : text.slice(bracket);
    // `(*done)(int)` has its name in its own parentheses, `done(int)` before
    const isNested = /^\(\s*[*&]/.test(after);
    const unnamed = isNested ? words : TypedefParamParser.withoutName(words);
    const own = isNested ? "" : (words[unnamed.length] ?? "");
    const first = unnamed.findIndex((word) => word === "*" || word === "&");
    const specifiers = first < 0 ? unnamed : unnamed.slice(0, first);
    const levels: string[][] = [];
    const operators: string[] = [];
    for (const word of first < 0 ? [] : unnamed.slice(first)) {
      if (word === "*") levels.push([]);
      if (word === "*" || word === "&") operators.push(word);
      else levels.at(-1)?.push(word);
    }
    return {
      specifiers,
      operators,
      levels,
      name: isNested ? HeaderParameterText.nestedName(after) : own,
      direct: own + after,
    };
  }

  /** `done` of `(*done)(uint32_t code)`; empty for `(*)(uint32_t code)` */
  private static nestedName(direct: string): string {
    const held = direct.slice(1, FunctionPointerSpelling.closing(direct, 0));
    return /([A-Za-z_]\w*)$/.exec(held.split(/[[(]/)[0].trim())?.[1] ?? "";
  }
}

export default HeaderParameterText;
