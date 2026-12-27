import type ITestResult from "../types/ITestResult";
import RunAccount from "../utils/RunAccount";

const PASSED: ITestResult = { passed: true };

/** An account of `fixtures`, and the lines it has reported. */
function open(fixtures: string[]): { account: RunAccount; reported: string[] } {
  const reported: string[] = [];
  const account = new RunAccount(fixtures, (fixture, result) =>
    reported.push(`${fixture} ${result.passed ? "passed" : result.message}`),
  );
  return { account, reported };
}

describe("RunAccount", () => {
  it("reports results in the order of the fixtures, whichever comes first", () => {
    const { account, reported } = open(["a", "b", "c"]);

    account.take("c", PASSED);
    account.take("a", PASSED);
    expect(reported).toEqual(["a passed"]);

    account.take("b", PASSED);
    expect(reported).toEqual(["a passed", "b passed", "c passed"]);
  });

  it("names the fixtures without a result, and is not green while there is one", () => {
    const { account } = open(["a", "b", "c"]);
    account.take("b", PASSED);

    expect(account.missing).toEqual(["a", "c"]);
    expect(account.isGreen).toBe(false);

    account.take("a", PASSED);
    account.take("c", PASSED);
    expect(account.missing).toEqual([]);
    expect(account.isGreen).toBe(true);
  });

  it("is not green once a fixture failed", () => {
    const { account } = open(["a", "b"]);
    account.take("a", PASSED);
    account.take("b", { passed: false, message: "no" });

    expect(account.missing).toEqual([]);
    expect(account.isGreen).toBe(false);
  });

  it("reports the results that waited for one that will not come", () => {
    const { account, reported } = open(["a", "b", "c", "d"]);
    account.take("b", PASSED);
    account.take("d", PASSED);
    expect(reported).toEqual([]);

    account.reportRest();
    expect(reported).toEqual(["b passed", "d passed"]);
    expect(account.missing).toEqual(["a", "c"]);
  });

  it.each([
    ["a second result", "a"],
    ["a result for a fixture it was not given", "z"],
  ])("refuses %s", (_what, fixture) => {
    const { account } = open(["a", "b"]);
    account.take("a", PASSED);

    expect(() => account.take(fixture, PASSED)).toThrow(/^harness fault: /);
  });

  it("counts every fixture once, as passed or as failed", () => {
    const { account } = open(["a", "b", "c", "d"]);
    account.take("a", PASSED);
    account.take("b", { passed: true, updated: true });
    account.take("c", { passed: false });
    account.take("d", { passed: false, noSnapshot: true });

    expect(account.totals).toEqual({
      passed: 2,
      failed: 2,
      updated: 1,
      noSnapshot: 1,
    });
  });

  describe("two fixtures that write one helper", () => {
    const written = (digest: string, passed = true): ITestResult => ({
      passed,
      ...(passed ? {} : { message: "its own failure" }),
      dependencyDigests: { "/t/helper.h": digest },
    });

    it("fails the second when their bytes differ, and names both", () => {
      const { account, reported } = open(["/t/one.cnx", "/t/two.cnx"]);
      account.take("/t/one.cnx", written("aaa"));
      account.take("/t/two.cnx", written("bbb"));

      expect(account.totals).toMatchObject({ passed: 1, failed: 1 });
      expect(reported[1]).toMatch(/Dependency disagreement: helper\.h/);
      expect(reported[1]).toMatch(/one\.cnx and two\.cnx/);
    });

    it("passes both when their bytes are equal", () => {
      const { account } = open(["/t/one.cnx", "/t/two.cnx"]);
      account.take("/t/one.cnx", written("aaa"));
      account.take("/t/two.cnx", written("aaa"));

      expect(account.isGreen).toBe(true);
    });

    it("leaves a failed fixture its own message", () => {
      const { account, reported } = open(["/t/one.cnx", "/t/two.cnx"]);
      account.take("/t/one.cnx", written("aaa"));
      account.take("/t/two.cnx", written("bbb", false));

      expect(reported[1]).toBe("/t/two.cnx its own failure");
    });
  });
});
