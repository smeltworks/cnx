import type ISourceSpan from "../../../types/ISourceSpan";
import type IDefinitionRead from "./IDefinitionRead";
import type TDefinitionPlace from "./TDefinitionPlace";
import type IFunctionUse from "./IFunctionUse";

/**
 * ADR-015: a part a function reads before it defines it on every path, which
 * its caller must have defined. An entry point has no caller, so each of its
 * needs that the program's start leaves undefined is E0381.
 */
interface IDefinitionNeed {
  readonly place: TDefinitionPlace;
  /** The part, by path: `""` for the whole place, a field's path in a struct */
  readonly path: string;
  /**
   * The value the read reads whole, by path: the struct whose field it
   * names, or the part itself -- what an error names as not fully defined
   */
  readonly value: string;
  /** In the function itself: the read, or the call that leads to it */
  readonly at: ISourceSpan;
  readonly read: IDefinitionRead;
  /** The call or handover `at` is, or null when `at` is the read */
  readonly through: IFunctionUse | null;
}

export default IDefinitionNeed;
