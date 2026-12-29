/**
 * ADR-016: where the parts of one scope are. A scope may be declared again in
 * another file, and the parts are one scope: each part names any member of
 * any part, and all of them are written to one C or C++ file.
 */
interface IScopeParts {
  /**
   * The file whose C or C++ file holds every part: the file of the first part
   * the run reaches.
   */
  readonly home: string;

  /**
   * The files that declare a part, in the order the run reaches them. `home`
   * is the first. A scope declared in one file has that file alone.
   */
  readonly files: readonly string[];
}

export default IScopeParts;
