import HeaderParser from "./HeaderParser";
import type IHeaderDeclaratorSyntax from "./types/IHeaderDeclaratorSyntax";
import type TCExternalDeclarationSyntax from "./types/TCExternalDeclarationSyntax";
import type TCppDeclarationSyntax from "./types/TCppDeclarationSyntax";
import EHeaderLanguage from "../1-Discover/types/EHeaderLanguage";
import DirectiveLines from "../../utils/DirectiveLines";

/** An identifier, as C spells one */
const IDENTIFIER = /[A-Za-z_]\w*/g;

/**
 * One token of a header's code: a comment, a string or character literal, an
 * identifier, or any other character but a space
 */
const TOKEN =
  /\/\*[\s\S]*?\*\/|\/\/[^\n]*|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|[A-Za-z_]\w*|\S/g;

/** A header's own macros and its text outside its directives */
interface IOwnMacros {
  /** Each macro a `#define` of the header names */
  readonly names: readonly string[];
  /** Those whose name no `(` follows: object-like macros */
  readonly objectLike: ReadonlySet<string>;
  readonly code: string;
}

/**
 * Whether a header uses a macro it defines where the parser cannot read the
 * header without expanding it (#945, #2745). Its directives are read by
 * `DirectiveLines`, the one reading of a file's directives.
 */
class OwnMacroUse {
  /**
   * Whether a header needs expanding to be read: it calls a macro it
   * defines, or writes a parameter's type with an object-like one. Both are
   * judged on `unexpanded`, the text a compile meets, whose skipped branches
   * are gone, and which 1.2 parses otherwise; `language` is the grammar it is
   * parsed by.
   */
  static needsExpansion(
    unexpanded: string,
    language: EHeaderLanguage,
  ): boolean {
    return (
      OwnMacroUse._callsOne(OwnMacroUse._read(unexpanded)) ||
      OwnMacroUse._writesParameterWithOne(unexpanded, language)
    );
  }

  private static _read(raw: string): IOwnMacros {
    const names: string[] = [];
    const objectLike = new Set<string>();
    let code = "";
    let from = 0;
    for (const directive of DirectiveLines.of(raw)) {
      code += raw.slice(from, directive.start);
      from = directive.end;
      if (directive.name !== "define") continue;
      // The name, and a `(` against it when the macro is function-like
      const defined = /^\s*([A-Za-z_]\w*)(\()?/.exec(directive.rest);
      if (defined === null) continue;
      names.push(defined[1]);
      if (defined[2] === undefined) objectLike.add(defined[1]);
    }
    return { names, objectLike, code: code + raw.slice(from) };
  }

  /**
   * A header that calls a macro it defines: the parser reads
   * `DECLARE_BUFFER(generated)` as a call, not the declaration it writes,
   * and so `DECL(generated)` through `#define DECL DECLARE_BUFFER`. One that
   * is only defined (`#define SENSOR_SCALE(x) ((x) * 2)`) writes nothing the
   * header declares.
   */
  private static _callsOne(own: IOwnMacros): boolean {
    return own.names.some((name) =>
      new RegExp(`\\b${name}[ \\t]*\\(`).test(own.code),
    );
  }

  /**
   * A header that writes a parameter's type with an object-like macro it
   * defines: `int32_t hand_value(HAND_ARGS);` under `#define HAND_ARGS const
   * Point *p`. Read unexpanded, its parameter is one of a type named
   * `HAND_ARGS`, which no header declares, so a call cannot tell what it
   * takes. A macro read as any other type stays as cnx reads it: ADR-044's
   * E0955 says when cnx cannot see through one.
   *
   * Read on the text a compile meets, whose skipped branches are gone. It is
   * parsed only when one of its macros is in parentheses outside a function's
   * body, where a parameter's type is: a header's text is chosen before its
   * cache record is looked up, so this runs on every run.
   */
  private static _writesParameterWithOne(
    unexpanded: string,
    language: EHeaderLanguage,
  ): boolean {
    const macros = OwnMacroUse._parenthesized(OwnMacroUse._read(unexpanded));
    if (macros.size === 0) return false;
    return OwnMacroUse._declarators(unexpanded, language).some((declarator) =>
      (declarator.parameters ?? []).some((parameter) =>
        (parameter.type.match(IDENTIFIER) ?? []).some((word) =>
          macros.has(word),
        ),
      ),
    );
  }

  /**
   * The object-like macros a header names in parentheses, but for those in a
   * function's body or an initializer: the braces that follow `)` or `=`. A
   * parameter list is never in one, and what a body calls is not a type.
   */
  private static _parenthesized(own: IOwnMacros): ReadonlySet<string> {
    const named = new Set<string>();
    const braces: boolean[] = [];
    let parentheses = 0;
    let previous = "";
    for (const [token] of own.code.matchAll(TOKEN)) {
      if (token.startsWith("/*") || token.startsWith("//")) continue;
      const inBody = braces.includes(true);
      if (token === "{") braces.push(previous === ")" || previous === "=");
      else if (token === "}") braces.pop();
      else if (inBody) {
        // Nothing in a body is a parameter's type
      } else if (token === "(") parentheses += 1;
      else if (token === ")") parentheses = Math.max(0, parentheses - 1);
      else if (parentheses > 0 && own.objectLike.has(token)) named.add(token);
      previous = token;
    }
    return named;
  }

  /** Every declarator `text` declares, read by its language's grammar */
  private static _declarators(
    text: string,
    language: EHeaderLanguage,
  ): IHeaderDeclaratorSyntax[] {
    switch (language) {
      case EHeaderLanguage.C:
        return OwnMacroUse._cDeclarators(
          HeaderParser.parseC(text).syntax?.declarations ?? [],
        );
      case EHeaderLanguage.Cpp:
        return OwnMacroUse._cppDeclarators(
          HeaderParser.parseCpp(text).syntax?.declarations ?? [],
        );
      default:
        return [];
    }
  }

  private static _cDeclarators(
    declarations: readonly TCExternalDeclarationSyntax[],
  ): IHeaderDeclaratorSyntax[] {
    return declarations.flatMap((declaration) => {
      if (declaration.kind === "declaration") {
        return declaration.declarators ?? [];
      }
      return declaration.declarator === null ? [] : [declaration.declarator];
    });
  }

  /** A C++ header's, those of its namespaces and classes included */
  private static _cppDeclarators(
    declarations: readonly TCppDeclarationSyntax[],
  ): IHeaderDeclaratorSyntax[] {
    return declarations.flatMap((declaration): IHeaderDeclaratorSyntax[] => {
      switch (declaration.kind) {
        case "functionDefinition":
          return [declaration.declarator];
        case "namespace":
          return OwnMacroUse._cppDeclarators(declaration.declarations);
        case "alias":
          return [];
        case "simple":
          return [
            ...(declaration.declarators ?? []),
            ...declaration.typeSpecifiers.flatMap((specifier) =>
              specifier.kind === "class"
                ? (specifier.class.members ?? []).flatMap((member) =>
                    member.kind === "functionDefinition"
                      ? [member.declarator]
                      : member.declarators,
                  )
                : [],
            ),
          ];
      }
    });
  }
}

export default OwnMacroUse;
