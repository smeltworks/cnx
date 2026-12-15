import type TMacroExpansion from "./TMacroExpansion";
import type TMemberMacro from "./TMemberMacro";

/**
 * The macros one `.cnx` file's compile ends with, as they bear on a
 * header struct's members (Devin, #2746): what each object-like macro would
 * do to a member it names, and where the compile actually expanded each name
 * in each header, which says whether the macro was in force at the member.
 */
interface IMemberMacros {
  /** What each object-like macro does to a member it names, in force there */
  readonly effects: ReadonlyMap<string, TMemberMacro>;
  /**
   * Each header the compile read, by path, to the names it expanded in that
   * header's own code (`TMacroExpansion`); a header it did not read is absent
   */
  readonly expandedIn: ReadonlyMap<
    string,
    ReadonlyMap<string, TMacroExpansion>
  >;
}

export default IMemberMacros;
