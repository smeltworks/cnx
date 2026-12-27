/** A test that the global main can call. */
interface IRunnableTest {
  /** Its `.test.cnx`, absolute */
  readonly path: string;
  /** The scope that has its `run` function */
  readonly scope: string;
}

export default IRunnableTest;
