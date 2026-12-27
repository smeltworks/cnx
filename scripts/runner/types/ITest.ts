import type ITargetXfail from "../../types/ITargetXfail";
import type TTestMode from "../../types/TTestMode";

/** A test: one `.test.cnx`. */
interface ITest {
  /** Absolute */
  readonly path: string;
  /** The languages it is generated in */
  readonly modes: readonly TTestMode[];
  /** The target its program names, or null when it is for all of the matrix */
  readonly target: string | null;
  /** cnx is given a target. Only a test about where one comes from says no. */
  readonly isGivenTarget: boolean;
  /** cnx must refuse it, with the errors in its `.expected.error` */
  readonly isError: boolean;
  /** It is executed, and not only compiled */
  readonly isExecuted: boolean;
  /** Its generated files are compiled */
  readonly isCompiled: boolean;
  /** It is a program of its own, with a `main` when it is executed */
  readonly isAlone: boolean;
  /** The function that the global main calls, or null when it has none */
  readonly run: string | null;
  /** The hand-written C or C++ files that its program needs, absolute */
  readonly links: readonly string[];
  /** Where it must fail until an issue is fixed */
  readonly xfails: readonly ITargetXfail[];
  /** What is wrong with a marker of it, or null. Then `xfails` is empty. */
  readonly markerProblem: string | null;
}

export default ITest;
