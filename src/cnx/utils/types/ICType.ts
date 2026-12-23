import type ICTypeLevel from "./ICTypeLevel";

/** One C type as the compiler tells types apart */
interface ICType {
  readonly base: string;
  /** `*` per pointer level, then `&` for a C++ reference */
  readonly indirection: string;
  /**
   * Each level's qualifiers: the base's, then one per `*` or `&` in
   * `indirection`, what that pointer or reference is itself. `const char *
   * const *` is const, const, then none (#2776 review). The last level is
   * the object's own, which is no part of its type's identity.
   */
  readonly levels: readonly ICTypeLevel[];
}

export default ICType;
