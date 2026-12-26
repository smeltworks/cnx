/**
 * The environment in which GCC reads the project's own files, whether a script
 * starts it or cnx does.
 *
 * A file must compile, or fail, in the same way on every machine. So the
 * folders that a developer has GCC search are left out. The home folder stays:
 * GCC does not look there, and ccache has its cache and its settings there.
 */
class CompilerEnvironment {
  /** GCC searches the folders that these name for the headers of every file */
  static readonly SEARCHED: readonly string[] = [
    "CPATH",
    "C_INCLUDE_PATH",
    "CPLUS_INCLUDE_PATH",
  ];

  static variables(): NodeJS.ProcessEnv {
    const variables = { ...process.env };
    for (const name of CompilerEnvironment.SEARCHED) delete variables[name];
    return variables;
  }
}

export default CompilerEnvironment;
