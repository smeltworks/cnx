/**
 * ADR-010: where no compile database is found, the help of each error a
 * database could have prevented says so, and names the line that names one.
 * One sentence, whichever pass reports the error.
 */
class CompileDatabaseHelp {
  static readonly NONE_FOUND =
    'No compile database was found: cnx reads compile_commands.json at the project root, or the one cnx.config.json names, as in "compileCommands": "build/compile_commands.json" (ADR-010)';
}

export default CompileDatabaseHelp;
