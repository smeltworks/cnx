import TestUtils from "../test-utils";
import type ITestResult from "../types/ITestResult";
import type ITestTotals from "../types/ITestTotals";
import TestOutcome from "./TestOutcome";

/**
 * What a run of the harness owes: one result for each fixture it was given.
 *
 * However its fixtures are run, in this process or in workers, every result
 * is taken here. So what a result has to pass before it counts, and what it
 * counts as, is decided in one place, and a fixture that never got a result is
 * known by name.
 */
class RunAccount {
  readonly totals: ITestTotals = {
    passed: 0,
    failed: 0,
    updated: 0,
    noSnapshot: 0,
  };

  /** The fixtures without a result, in their own order */
  private readonly open: Set<string>;

  /** The fixtures not reported yet, in their own order */
  private unreported: readonly string[];

  /** The results that wait for one of an earlier fixture */
  private readonly waiting = new Map<string, ITestResult>();

  /**
   * #1544: which fixture wrote each dependency's generated file first, and
   * what it wrote. No single fixture can know that it is the second writer.
   */
  private readonly dependencyWriters = new Map<
    string,
    { fixture: string; digest: string }
  >();

  /** @param report - Told of each result, in the order of the fixtures */
  constructor(
    fixtures: readonly string[],
    private readonly report: (fixture: string, result: ITestResult) => void,
  ) {
    this.open = new Set(fixtures);
    this.unreported = fixtures;
  }

  /** Enter a fixture's result. A second one, or one nobody asked for, throws. */
  take(fixture: string, result: ITestResult): void {
    if (!this.open.delete(fixture)) {
      throw new Error(
        `harness fault: a result arrived for ${fixture}, which has one already or is not part of this run`,
      );
    }
    const settled = this.compareHelpers(fixture, result);
    this.count(settled);
    this.waiting.set(fixture, settled);
    this.reportInOrder();
  }

  /** The fixtures that have no result. */
  get missing(): readonly string[] {
    return [...this.open];
  }

  /** Whether every fixture has a result, and none of them failed. */
  get isGreen(): boolean {
    return this.open.size === 0 && this.totals.failed === 0;
  }

  /** Report the results that waited for one that will not come. */
  reportRest(): void {
    this.unreported = this.unreported.filter((fixture) =>
      this.waiting.has(fixture),
    );
    this.reportInOrder();
  }

  /**
   * #1544: a dependency's generated files belong to the program that included
   * them, so two fixtures that share a helper must agree on its bytes -- only
   * one file survives on disk. A disagreement fails the fixture that brought
   * it, so that it prints and counts like any failure.
   */
  private compareHelpers(fixture: string, result: ITestResult): ITestResult {
    const disagreement = TestUtils.findDependencyDisagreement(
      fixture,
      result.dependencyDigests ?? {},
      this.dependencyWriters,
    );
    return disagreement !== null && result.passed
      ? { ...result, passed: false, message: disagreement }
      : result;
  }

  /**
   * Issue #1397: this reads the SAME outcome the printed line renders, rather
   * than re-deriving one from `passed`/`noSnapshot`. `noSnapshot` counts a
   * subset of `failed`, so the totals partition the fixtures instead of holding
   * one twice.
   */
  private count(result: ITestResult): void {
    const outcome = TestOutcome.classify(result);
    if (outcome.kind === "updated") {
      this.totals.updated += 1;
      this.totals.passed += 1;
      return;
    }
    if (outcome.kind === "passed") {
      this.totals.passed += 1;
      return;
    }
    // Same exhaustiveness guard as the printed line: without it a new kind
    // would be counted as a failure here and rendered as one there -- each
    // place defaulting on its own, which is what TTestOutcome exists to prevent.
    if (outcome.kind !== "failed") {
      const unhandled: never = outcome;
      throw new Error(`unhandled test outcome: ${JSON.stringify(unhandled)}`);
    }
    this.totals.failed += 1;
    if (outcome.missingSnapshot) this.totals.noSnapshot += 1;
  }

  private reportInOrder(): void {
    let reported = 0;
    for (const fixture of this.unreported) {
      const result = this.waiting.get(fixture);
      if (result === undefined) break;
      this.waiting.delete(fixture);
      this.report(fixture, result);
      reported += 1;
    }
    this.unreported = this.unreported.slice(reported);
  }
}

export default RunAccount;
