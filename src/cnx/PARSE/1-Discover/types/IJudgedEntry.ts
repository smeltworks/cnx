/**
 * ADR-010: how cnx runs one entry of the compile database, once it has
 * judged that entry safe to run: the compiler file it runs, the run's own
 * or its counterpart, and the entry's arguments for preprocessing its file
 */
interface IJudgedEntry {
  readonly driver: string;
  readonly args: readonly string[];
}

export default IJudgedEntry;
