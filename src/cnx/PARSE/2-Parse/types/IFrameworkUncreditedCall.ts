/**
 * ADR-015: a call a framework's function makes, by a name the program's
 * functions may have, that calls none of them, and why: the compilation
 * uses the name in a way cnx does not follow (`unfollowed`), declares
 * something of its own by it (`own`), or the caller's own parameter or
 * local has it (`local`)
 */
interface IFrameworkUncreditedCall {
  readonly callee: string;
  /** How many arguments the call passes */
  readonly arguments: number;
  readonly why: "unfollowed" | "own" | "local";
  /** The file, as the build names it, whose use of the name is why */
  readonly file: string;
}

export default IFrameworkUncreditedCall;
