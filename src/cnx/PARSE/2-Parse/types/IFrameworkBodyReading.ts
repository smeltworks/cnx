import type CompilationNameUses from "../CompilationNameUses";
import type IFrameworkCall from "./IFrameworkCall";
import type TFrameworkFlow from "./TFrameworkFlow";

/** ADR-015: what reading a C or C++ function's body tells */
interface IFrameworkBodyReading {
  /** The ways through the body, or null when it is not read */
  readonly flow: TFrameworkFlow | null;
  /**
   * Each name of the program's functions the body uses other than in a
   * call, where no declaration of its own hides the function
   */
  readonly usedOtherwise: CompilationNameUses;
  /** Where the body names one of its own: a parameter, or a local it declares */
  readonly ownNames: ReadonlySet<number>;
  /** Each call the body makes of one of its own names, which calls no function of the program's */
  readonly callsOfOwnNames: readonly IFrameworkCall[];
}

export default IFrameworkBodyReading;
