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
  /** The names of its bases that no template's arguments follow */
  readonly bases: readonly string[];
  /** The class whose body holds it, or null */
  readonly enclosing: IFrameworkClass | null;
  /** Its members' declarations, in order */
  readonly members: IFrameworkMember[];
  /** The names of the program's functions its members have */
  readonly memberNames: Set<string>;
}

export default IFrameworkClass;
