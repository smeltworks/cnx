/**
 * ADR-015: one of the names the program's functions may have, and the first
 * file, as the build names it, that uses it in the way a reading records
 */
interface IFrameworkNameUse {
  readonly name: string;
  readonly file: string;
}

export default IFrameworkNameUse;
