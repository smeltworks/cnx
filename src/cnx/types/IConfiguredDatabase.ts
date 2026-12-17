/**
 * ADR-010: the compile database a config file names, for a build that writes
 * it elsewhere than the project root: `"compileCommands"` in `cnx.config.json`
 */
interface IConfiguredDatabase {
  /** The database, made absolute from the config's folder; null when the value is not a path */
  readonly path: string | null;
  /** The value as the config writes it, which an error names */
  readonly written: string;
  /** The config file that names it, where an error about it is placed */
  readonly namedIn: string;
}

export default IConfiguredDatabase;
