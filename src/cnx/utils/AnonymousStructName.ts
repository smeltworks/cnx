import type IAnonymousMemberSpelling from "./types/IAnonymousMemberSpelling";
import type IAnonymousStructSpelling from "./types/IAnonymousStructSpelling";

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
    const pointed = `${"*".repeat(declarator.pointerDepth)}${declarator.name ?? ""}`;
    const named =
      declarator.functionPointerParams === null
        ? pointed
        : `(${pointed})(${declarator.functionPointerParams})`;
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
   * How a message names a struct: by its name, or for one a header nests
   * with no name, which has only its text, by `holder`, the field holding it
   */
  static describe(structName: string, holder: string | null): string {
    return holder !== null && AnonymousStructName.is(structName)
      ? `the struct in field '${holder}'`
      : `'${structName}'`;
  }
}

export default AnonymousStructName;
