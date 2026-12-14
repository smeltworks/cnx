import BuildMachine from "../../utils/BuildMachine";
import type TResolvedTarget from "../TResolvedTarget";
import type ITargetDescription from "../ITargetDescription";

/**
 * The machine a fixture that does not name one is on: a pinned `linux-x64`,
 * not the runner. Read from the real machine, the same fixture asserted a
 * different `isBuildMachine` on an x86-64 and an AArch64 runner, and asserted
 * nothing at all on a machine the catalog has no row for -- a unit test may
 * not depend on which machine runs it. A fixture that wants the runner says
 * so in `platform`.
 */
const testMachine = "linux-x64";

/**
 * A settled run target a test supplies.
 *
 * The five hand-written `kind: "resolved"` literals this replaces set the
 * `isBuildMachine` Boolean beside the description that decides it, so a
 * fixture could state that a target is the build machine's row while giving
 * that description no `host_platform` -- a state 1.4 cannot produce, and one
 * no check would have caught. The Boolean is decided here the way production
 * decides it (`BuildMachine.describes`), from the description and the machine,
 * so a fixture that wants it says so in the field the predicate reads.
 *
 * A partial description is allowed: most of these tests care about two widths
 * or one flag, and a `critical` block does not need `pointer_bits` to be judged.
 */
class TestResolvedTarget {
  static of(
    description: ITargetDescription,
    given: {
      /** The name the run gave it, when not the row's own */
      name?: string;
      /** Which rung named it */
      source?: "pragma" | "option" | "platformio";
      /** The machine the fixture pretends to be on */
      platform?: string;
    } = {},
  ): TResolvedTarget {
    return {
      kind: "resolved",
      name: given.name ?? description.name,
      source: given.source ?? "pragma",
      description,
      isBuildMachine: BuildMachine.describes(
        description,
        given.platform ?? testMachine,
      ),
    };
  }
}

export default TestResolvedTarget;
