import COMPILER_SEARCH_VARIABLES from "../../src/cnx/types/COMPILER_SEARCH_VARIABLES";

/**
 * The environment in which GCC reads the project's own files, whether a script
 * starts it or cnx does.
 *
 * A file must compile, or fail, in the same way on every machine. So the
 * folders that a developer has GCC search are left out, and GCC speaks English,
 * in which the scripts read what it says and the fixtures quote it. The home
 * folder stays: GCC does not look there, and ccache has its cache and its
 * settings there.
 */
class CompilerEnvironment {
  /** GCC searches the folders that these name for the headers of every file */
  static readonly SEARCHED: readonly string[] = COMPILER_SEARCH_VARIABLES;

  /**
   * For one compiler.
   *
   * @param from - the environment that it is made of: this process's, or one
   *   that a launch of cnx also has
   */
  static variables(from: NodeJS.ProcessEnv = process.env): NodeJS.ProcessEnv {
    const variables = { ...from };
    CompilerEnvironment.leaveTheDeveloper(variables);
    return variables;
  }

  /**
   * For a process whose every compiler and analyzer reads those files, before
   * it starts one. All that it starts has this environment too.
   */
  static enter(): void {
    CompilerEnvironment.leaveTheDeveloper(process.env);
  }

  private static leaveTheDeveloper(variables: NodeJS.ProcessEnv): void {
    for (const name of CompilerEnvironment.SEARCHED) delete variables[name];
    // It outranks LANG and LC_MESSAGES, and with it GCC ignores LANGUAGE
    variables.LC_ALL = "C";
  }
}

export default CompilerEnvironment;
