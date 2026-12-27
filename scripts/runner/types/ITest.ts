import type TTestMode from "../../types/TTestMode";

/** A test: one `.test.cnx`. */
interface ITest {
  /** Absolute */
  readonly path: string;
  /** The languages it is generated in */
  readonly modes: readonly TTestMode[];
  /** cnx must refuse it, with the errors in its `.expected.error` */
  readonly isError: boolean;
  /** The scope that has its `run` function, or null when it has none */
  readonly scope: string | null;
}

export default ITest;
