/**
 * ADR-030 (#2275): which variable of a scope is declared from which, for the
 * whole run, as `VariableNeeds.derive` settled it.
 */
interface IVariableNeeds {
  /**
   * By C name, a scope variable's place in the order C defines the run's
   * scope variables in: each one after every variable of its scope that its
   * initializer or an array size names. A scope declares its variables in
   * any order (ADR-016), so this is the order of the source only where no
   * variable names one declared below it.
   */
  readonly rankByCName: ReadonlyMap<string, number>;

  /**
   * By file, then by where a name is written in the declaration of a scope
   * variable (`VariableNeeds.key`): the variables that name leads back
   * through to the variable being declared, as their authors name them, the
   * declared one first and last. Only a name on such a chain has an entry.
   * No order declares a variable from itself.
   */
  readonly cycles: ReadonlyMap<
    string,
    ReadonlyMap<string, ReadonlyArray<string>>
  >;
}

export default IVariableNeeds;
