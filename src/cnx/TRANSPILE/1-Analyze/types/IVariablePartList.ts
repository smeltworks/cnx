/** A variable's parts (`VariableParts`), and what each kind of part needs */
interface IVariablePartList {
  readonly parts: readonly string[];
  /** The parts ADR-044 bounds */
  readonly bounded: ReadonlySet<string>;
  /**
   * Each part no program can write -- a header bit-field cnx cannot write
   * (E0944, E0946) -- and why its struct cannot be fully defined
   */
  readonly undefinable: ReadonlyMap<string, string>;
}

export default IVariablePartList;
