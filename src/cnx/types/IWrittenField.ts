/**
 * ADR-044 (#2602): a field a struct initializer writes, with the fields its
 * own struct initializer writes, or null where its value is written whole.
 * Plain data, so a symbol carrying it stays serializable (#1298).
 */
interface IWrittenField {
  readonly name: string;
  readonly fields: readonly IWrittenField[] | null;
}

export default IWrittenField;
