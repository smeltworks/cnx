import BuildMachine from "../../utils/BuildMachine";
import type TResolvedTarget from "../TResolvedTarget";
import type ITargetDescription from "../ITargetDescription";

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
        given.platform ?? BuildMachine.platform(),
      ),
    };
  }
}

export default TestResolvedTarget;
