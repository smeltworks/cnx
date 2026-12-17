/**
 * ADR-044 (#2602): a field a struct initializer writes, or an element an
 * array initializer writes (`[k]`, or `[*]` for its fill), with the fields
 * its own value writes, or null where its value is written whole.
 * Plain data, so a symbol carrying it stays serializable (#1298).
 */
interface IWrittenField {
  readonly name: string;
  readonly fields: readonly IWrittenField[] | null;
}

export default IWrittenField;
