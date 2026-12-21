/** ADR-015: what reading a C++ compilation's classes and the names of its types tells */
interface IFrameworkClassReading {
  /** Where the compilation names something a class's scope keeps apart from the program's functions */
  readonly apart: ReadonlySet<number>;
  /**
   * The names the compilation proves name no array: each type it gives one
   * is a class's, an enumeration's, or one spelled as a type proven no array
   */
  readonly namesProvenNoArray: ReadonlySet<string>;
}

export default IFrameworkClassReading;
