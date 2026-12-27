import TestMarkers from "./TestMarkers";
import type TargetMatrix from "./TargetMatrix";
import type ITargetCell from "./types/ITargetCell";
import type ITargetXfail from "./types/ITargetXfail";
import type TTestMode from "./types/TTestMode";

/** The targets that a test fails for until an issue is fixed. */
class TargetXfails {
  /**
   * The fixture's \`// test-target-xfail\` markers, or why one is malformed.
   *
   * \`// test-target-xfail: <target>... [c|cpp] #<issue> ["<text>"]\`: each
   * named target's cells must fail until the issue is fixed -- in the named
   * mode only, when one is given, and with a failure containing the quoted
   * text, when one is given. A marker must name an issue, so an expected
   * failure always says what fixes it.
   */
  static of(source: string, matrix: TargetMatrix): ITargetXfail[] | string {
    const xfails: ITargetXfail[] = [];
    for (const match of source.matchAll(
      TestMarkers.globalSpellingOf("test-target-xfail"),
    )) {
      const argument = match[1].trim();
      const usage = `\`// test-target-xfail: ${argument}\` must name targets, an optional mode, an issue and an optional quoted failure text, e.g. \`// test-target-xfail: avr cpp #1234 "shift count"\``;
      const quoted = /^(.*?)[ \t]+"([^"]+)"$/.exec(argument);
      const words = (quoted?.[1] ?? argument).split(/[ \t]+/);
      const issue = /^#(\d+)$/.exec(words.at(-1) ?? "");
      if (issue === null || words.length < 2) {
        return usage;
      }
      const modes = words.filter(
        (word): word is TTestMode => word === "c" || word === "cpp",
      );
      if (modes.length > 1) {
        return usage;
      }
      const targets = words
        .slice(0, -1)
        .filter((word) => word !== "c" && word !== "cpp");
      if (targets.length === 0) {
        return usage;
      }
      for (const target of targets) {
        const cell = matrix.cellOf(target);
        if (cell === undefined) {
          return `\`// test-target-xfail: ${argument}\` names '${target}', which is not a catalog target`;
        }
        xfails.push({
          target: cell,
          mode: modes.at(0),
          issue: Number(issue[1]),
          ...(quoted === null ? {} : { expect: quoted[2] }),
        });
      }
    }
    return xfails;
  }

  /**
   * A cell's outcome once its \`// test-target-xfail\` marker, if any, is
   * applied: a marked cell must fail (#1668 box 12, "it must still fail"), and
   * an unmarked one must not.
   */
  static settle(
    target: string,
    mode: TTestMode,
    failure: string | null,
    passed: "executed" | "compiled",
    xfails: readonly ITargetXfail[],
    matrix: TargetMatrix,
  ): ITargetCell {
    const xfail = xfails.find(
      (candidate) =>
        candidate.target === matrix.cellOf(target) &&
        (candidate.mode === undefined || candidate.mode === mode),
    );
    if (xfail === undefined) {
      return failure === null
        ? { target, mode, outcome: passed }
        : { target, mode, outcome: "failed", detail: failure };
    }
    if (failure === null) {
      return {
        target,
        mode,
        outcome: "failed",
        detail: `\`// test-target-xfail: ${xfail.target} #${xfail.issue}\` expects ${target} to fail, and it passed: remove the marker and update #${xfail.issue}`,
      };
    }
    if (xfail.expect !== undefined && !failure.includes(xfail.expect)) {
      return {
        target,
        mode,
        outcome: "failed",
        detail: `\`// test-target-xfail\` expects ${target} to fail with "${xfail.expect}" (#${xfail.issue}), and it failed otherwise: ${failure}`,
      };
    }
    return {
      target,
      mode,
      outcome: "xfail",
      detail: `#${xfail.issue}: ${failure}`,
    };
  }
}

export default TargetXfails;
