/**
 * What 1.4 Resolve needs to work out which files each file can see: the `.cnx`
 * include graph exactly as 1.1 discovery resolved it.
 *
 * `cnxIncludesByFile` maps a file to its DIRECT includes, in source order,
 * and a file with no entry includes nothing. Resolve takes the closure over
 * this map and never reads a file or builds a search path (#1435): the second
 * derivation it used to make re-read files from disk under a weaker search
 * path and the opposite cycle rule, and rejected programs discovery accepted.
 */
interface IVisibilityInput {
  readonly cnxIncludesByFile: ReadonlyMap<
    string,
    ReadonlyArray<{ path: string }>
  >;

  /**
   * The files' paths in the order the run reaches their text, as 1.1
   * discovery decided it. ADR-016: a scope's home is its first part in this
   * order.
   */
  readonly reachOrder: readonly string[];
}

export default IVisibilityInput;
