import type IValueSite from "../../../types/IValueSite";
import type TValueSite from "../../../types/TValueSite";
import type TExpression from "../../../types/syntax/TExpression";
import invariant from "../../../utils/invariant";

/** The arguments among the values 2.1's walk gave a site */
class ArgumentSites {
  /**
   * Each argument as it is written, with the call site it binds at: a
   * conditional's arms land at their argument's site too, and are not
   * arguments themselves. 2.1 decides each one's held C pointer from it and
   * 2.2 plans each one from it, so both read the same arguments (#2776
   * review).
   */
  static *of(
    sites: ReadonlyMap<TExpression, IValueSite>,
  ): Generator<[TExpression, Extract<TValueSite, { kind: "argument" }>]> {
    for (const [expression, at] of sites) {
      const site = at.site;
      if (site.kind !== "argument") continue;
      const call = site.call.ops[site.op];
      invariant(call?.kind === "call", "an argument site names a call");
      if (call.arguments[site.argument] === expression) {
        yield [expression, site];
      }
    }
  }
}

export default ArgumentSites;
