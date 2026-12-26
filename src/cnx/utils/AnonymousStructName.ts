import type IAnonymousMemberSpelling from "./types/IAnonymousMemberSpelling";
import type IAnonymousStructSpelling from "./types/IAnonymousStructSpelling";
import type IUnnamedStructHolder from "./types/IUnnamedStructHolder";

/**
 * The name a struct or union a header nests with no tag goes by: the text its
 * member's type spells it as, `struct { uint8_t a; }`, under which its
 * members are recorded (ADR-015)
 */
class AnonymousStructName {
  private static readonly OPEN = /\b(?:struct|union) \{/;

  /**
   * The name of a struct or union with no tag: its keyword and a declaration
   * of each member, `type *name[4];`, the declarator's whole shape written,
   * so two such structs share a name only where their members are the same:
   * the same types, names, indirection, lengths and widths
   */
  static spell(
    keyword: "struct" | "union",
    members: readonly IAnonymousMemberSpelling[],
  ): string {
    return members.length === 0
      ? `${keyword} { }`
      : `${keyword} { ${members.map(AnonymousStructName.memberText).join(" ")} }`;
  }

  /** `type *name[4];`, `type name : 3;`, `type (*name)(int);`, or `type;` */
  private static memberText(member: IAnonymousMemberSpelling): string {
    const declarator = member.declarator;
    if (declarator === null) return `${member.type};`;
    const pointed = `${"*".repeat(declarator.pointerLevels.length)}${declarator.name ?? ""}`;
    const { before, after } = declarator.returned ?? { before: "", after: "" };
    const named =
      declarator.functionPointerParams === null
        ? pointed
        : `${before}(${pointed})(${declarator.functionPointerParams})${after}`;
    const lengths = declarator.arrayDimensions
      .map((length) => `[${length}]`)
      .join("");
    const width =
      declarator.bitWidth === undefined ? "" : ` : ${declarator.bitWidth}`;
    return `${member.type} ${named}${lengths}${width};`;
  }

  /**
   * The anonymous struct a C type spells, and what stands outside its braces:
   * a qualifier or `*` inside them is a member's. Null where it spells none.
   */
  static of(cType: string): IAnonymousStructSpelling | null {
    const open = AnonymousStructName.OPEN.exec(cType);
    const close = cType.lastIndexOf("}");
    if (open === null || close < open.index) return null;
    return {
      name: cType.slice(open.index, close + 1),
      outside: (cType.slice(0, open.index) + cType.slice(close + 1)).trim(),
    };
  }

  /** Whether a struct's name is such a text, with nothing outside it */
  static is(name: string): boolean {
    return AnonymousStructName.of(name)?.outside === "";
  }

  /**
   * What a C type writes outside the braces of a struct with no name, where a
   * `*`, a `(` or a qualifier is the type's own and not a member's (#1609);
   * the whole text of a type that spells no such struct
   */
  static outsideOf(cType: string): string {
    return AnonymousStructName.of(cType)?.outside ?? cType;
  }

  /**
   * How a message names a struct: by its name, or for one a header writes
   * with no name, which has only its text, by `holder`, the field or the
   * place holding it
   */
  static describe(
    structName: string,
    holder: IUnnamedStructHolder | null,
  ): string {
    if (holder === null || !AnonymousStructName.is(structName)) {
      return `'${structName}'`;
    }
    return holder.kind === "field"
      ? `the struct in field '${holder.name}'`
      : `the struct in '${holder.name}'`;
  }
}

export default AnonymousStructName;
