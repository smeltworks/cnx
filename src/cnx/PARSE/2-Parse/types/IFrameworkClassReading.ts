/** ADR-015: what reading a C++ compilation's classes and the names of its types tells */
interface IFrameworkClassReading {
  /** Where the compilation names something a class's scope keeps apart from the program's functions */
  readonly apart: ReadonlySet<number>;
  /**
   * The names the compilation proves name no array where a use at file
   * scope spells one alone: each type such a use may find by it is a
   * class's, an enumeration's, or one spelled as a type proven no array
   */
  readonly namesProvenNoArray: ReadonlySet<string>;
  /** The names it proves name no array where a qualifier qualifies one, which may find a type in any scope */
  readonly qualifiedNamesProvenNoArray: ReadonlySet<string>;
}

export default IFrameworkClassReading;
