/**
 * A table read with a name the program wrote. An object literal also answers
 * for what every object inherits, so a type named `toString` or `constructor`
 * was read as one of its entries. This one has no prototype: only its own
 * names answer, to `table[name]` and to `in` alike.
 */
class NameTable {
  static of<T>(
    entries: Readonly<Record<string, T>>,
  ): Readonly<Record<string, T>> {
    const table: Record<string, T> = Object.create(null);
    return Object.freeze(Object.assign(table, entries));
  }
}

export default NameTable;
