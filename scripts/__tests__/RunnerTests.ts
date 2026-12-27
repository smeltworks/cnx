/**
 * Made-up tests as the test runner's list has them, for the tests of the
 * parts of the runner that only compute.
 */
import { join } from "node:path";

import TestPlace from "../runner/TestPlace";
import type ITest from "../runner/types/ITest";

class RunnerTests {
  /** A place that nothing is read from: only its paths are used. */
  static readonly PLACE = new TestPlace(join("/", "a-place"));

  /**
   * A test for C and C++ that is compiled for every target of the matrix.
   *
   * @param name - its path from the place's root, without `.test.cnx`
   * @param changes - what it declares otherwise
   */
  static test(
    name: string,
    changes: Partial<ITest> = {},
    place: TestPlace = RunnerTests.PLACE,
  ): ITest {
    return {
      path: join(place.root, `${name}.test.cnx`),
      modes: ["c", "cpp"],
      target: null,
      isGivenTarget: true,
      isError: false,
      isExecuted: false,
      isCompiled: true,
      isAlone: false,
      run: null,
      links: [],
      xfails: [],
      markerProblem: null,
      ...changes,
    };
  }
}

export default RunnerTests;
