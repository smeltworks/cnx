/**
 * ADR-049: what one target-description field may hold.
 */
interface ITargetFieldSpec {
  readonly kind: "unsigned" | "boolean" | "string";
  /**
   * Whether the field is one of the platform facts: it changes what a
   * program means, so `equal` compares it, a program may describe it with a
   * pragma, and every row and every inline description must give it. The
   * fields that are not facts -- `name`, the two toolchain fields, and
   * `host_platform` -- say who compiles the row or what it is called, never
   * what it means.
   */
  readonly fact: boolean;
  /**
   * Whether one may leave the field out. Every non-fact may be absent except
   * `name`, which every row and inline description carries; no fact may be.
   * A separate flag from `fact` because the two are different questions --
   * `name` is required and not a fact -- and because conflating them made
   * `PLATFORM_FACTS` a filter over optionality, which read `host_platform`
   * out of the facts for the wrong reason.
   */
  readonly optional: boolean;
  /** The values an unsigned field may take, when the schema lists them */
  readonly allowed?: readonly number[];
  /** The smallest value an unsigned field may take, when the schema bounds it */
  readonly min?: number;
}

export default ITargetFieldSpec;
