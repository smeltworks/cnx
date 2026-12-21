import type IFrameworkMember from "./IFrameworkMember";

/** ADR-015: a class whose body a C++ compilation has */
interface IFrameworkClass {
  /** Where its body's opening brace is */
  readonly open: number;
  /** Where its body's closing brace is */
  readonly close: number;
  /** Its name, or null for a class that has none */
  readonly name: string | null;
  /** Where its name is, or -1 for none */
  readonly nameAt: number;
  /**
   * Each base's spelling, its names in order, as `vendor`, `Base` spell
   * `vendor::Base`; a base whose class a template's arguments or `decltype`
   * give has none
   */
  readonly bases: readonly (readonly string[])[];
  /** The class whose body holds it, or null */
  readonly enclosing: IFrameworkClass | null;
  /** Its members' declarations, in order */
  readonly members: IFrameworkMember[];
  /** The names of the program's functions its members have */
  readonly memberNames: Set<string>;
}

export default IFrameworkClass;
