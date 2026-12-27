/** Something that is wrong with a test, or with the program as a whole. */
interface ITestProblem {
  /** The `.cnx` file it is about, absolute, or null for the whole program */
  readonly path: string | null;
  readonly message: string;
}

export default ITestProblem;
