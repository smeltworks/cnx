import type TSymbol from "./symbols/TSymbol";

/**
 * A file's public interface, decided once by 2.2 and read by every later
 * site: the `.c`'s self-include, the header capture, and each "does the
 * header define this?" question the `.c` asks (#1300).
 *
 * The two decisions it holds used to be made separately, once each by 2.2 and
 * 2.3, and the header capture then asked again for each type and register.
 * They agreed only while their two predicates did.
 */
interface IPublicInterfacePlan {
  /**
   * Whether the file writes a header, which its `.c` then includes first
   * (#1161, #1164). A header can declare nothing: a public variable C cannot
   * name still counts, because a file that includes this one reaches this
   * file's includes through its header.
   */
  readonly exists: boolean;
  /**
   * What the header declares, in collection order, with its structs each
   * after every struct it holds (ADR-030)
   */
  readonly declares: readonly TSymbol[];
  /** The transpiled C names of `declares`: the `.c` does not define them again */
  readonly declaredCNames: ReadonlySet<string>;
}

export default IPublicInterfacePlan;
