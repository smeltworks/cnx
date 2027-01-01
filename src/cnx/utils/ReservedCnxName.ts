/**
 * ReservedCnxName - the single source of truth for names the transpiler invents.
 *
 * ADR-063 part 2 reserves the `cnx_` prefix, compared case-insensitively, for
 * every name that corresponds to no user declaration: temporaries, the strlen
 * cache, overflow helpers, include guards. A user identifier may not begin with
 * it (E0202), which is what makes the transpiler's namespace and the user's
 * disjoint.
 *
 * Before this module each family spelled its own convention — `_tmp<N>`,
 * `_<var>_len`, `_cnx_tmp_<N>`, `cnx_clamp_*`, `<BASENAME>_H` — and three of the
 * five chose shapes a user could declare. Issue #1131 verified the consequence:
 * a user global `_msg_len` was shadowed by the generated strlen cache and every
 * later read silently bound to the wrong storage, with a clean `-Wall -Wextra`
 * compile and exit 0. Route all invented names through here.
 *
 * NOT for qualified user names (`Scope__member`). Those are built by
 * QualifiedCName, and the two must not be confused: `__` asserts "qualified user
 * name, component boundary here", which a temporary has no business claiming.
 */
import type TOverflowBehavior from "../types/TOverflowBehavior";
class ReservedCnxName {
  /**
   * The reserved prefix, in the case used for C identifiers.
   *
   * Rejected in user declarations by E0202 (1.2's IdentifierForm).
   */
  static readonly PREFIX = "cnx_";

  /**
   * Whether an identifier sits in the transpiler's reserved namespace.
   *
   * Prefix-only and case-insensitive, exactly as ADR-063 states. `my_cnx_buffer`
   * is legal — a prefix is all that is needed to keep the namespaces disjoint,
   * so that is all this checks.
   */
  static isReserved(identifierName: string): boolean {
    return identifierName.toLowerCase().startsWith(ReservedCnxName.PREFIX);
  }

  /**
   * Name for a generated temporary, e.g. `cnx_tmp3`.
   *
   * Replaces the former `_tmp<N>` (slice-assignment unroll) and `_cnx_tmp_<N>`
   * (argument temporary). Both drew from the same counter, so unifying the
   * spelling cannot make two live temporaries collide.
   */
  static temporary(counter: number): string {
    return `${ReservedCnxName.PREFIX}tmp${counter}`;
  }

  /**
   * Name for the cached `strlen` of a string variable, e.g. `cnx_len_message`.
   *
   * The variable name is a suffix rather than an infix (the former shape was
   * `_<var>_len`) so that every generated name reads prefix-first.
   */
  static stringLengthCache(variableName: string): string {
    return `${ReservedCnxName.PREFIX}len_${variableName}`;
  }

  /**
   * ADR-044 (#2602): the `const` local a bounded parameter passed by value is
   * narrowed into on entry, e.g. `cnx_narrowed_percent`. No other family's
   * second word is `narrowed`, so it meets none of them.
   */
  static narrowedParameter(parameterCName: string): string {
    return `${ReservedCnxName.PREFIX}narrowed_${parameterCName}`;
  }

  /**
   * MISRA C:2012 Rule 17.8 (#2817): the local a `mut` C string parameter is
   * copied into on entry, e.g. `cnx_copied_name`. No other family's second
   * word is `copied`.
   */
  static copiedParameter(parameterCName: string): string {
    return `${ReservedCnxName.PREFIX}copied_${parameterCName}`;
  }

  /**
   * ADR-044 (#1790): an overflow helper of either family, `cnx_wrap_div_i32`.
   *
   * The clamp family already conformed before ADR-063 part 2; both families
   * are routed through here so the prefix has exactly one definition.
   */
  static overflowHelper(
    behavior: TOverflowBehavior,
    operation: string,
    cnxType: string,
  ): string {
    return `${ReservedCnxName.PREFIX}${behavior}_${operation}_${cnxType}`;
  }

  /**
   * ADR-051: a `safe_div`/`safe_mod` helper, `cnx_safe_div_u8`, or
   * `cnx_safe_wrap_div_i32` where a signed quotient wraps (#1790). ADR-044
   * (#2602): one that reduces its quotient into its operands' bounds, or
   * narrows its result into its output's, names each by its behavior after
   * the type, `cnx_safe_div_u8_wrap_bounds_into_clamp_bounds`, so one name
   * has one body. Every other family's second word is not `safe`.
   */
  static safeDivisionHelper(
    operation: "div" | "mod",
    cnxType: string,
    wraps: boolean,
    reduction: TOverflowBehavior | null,
    narrowing: TOverflowBehavior | null,
  ): string {
    const family = wraps ? "wrap_" : "";
    const reduced = reduction === null ? "" : `_${reduction}_bounds`;
    const narrowed = narrowing === null ? "" : `_into_${narrowing}_bounds`;
    return `${ReservedCnxName.PREFIX}safe_${family}${operation}_${cnxType}${reduced}${narrowed}`;
  }

  /**
   * ADR-034 (#2583): a value clamped into an enum, to its nearest member: a
   * bitmap field's read, and each enum-typed field of a whole-bitmap write.
   * An ADR-044 helper is `cnx_clamp_<operation>_<type>`, and no operation is
   * `enum` with no type after it, so the two `cnx_clamp_` names cannot meet.
   */
  static readonly ENUM_CLAMP_HELPER = `${ReservedCnxName.PREFIX}clamp_enum`;

  /**
   * ADR-034 (#2583): a value known only at run time written to a whole
   * bitmap, its enum-typed field clamped to the enum's nearest member,
   * `cnx_clamp_enum_field_u8`. No ADR-044 operation is `enum_field`.
   */
  static enumFieldClampHelper(backingType: string): string {
    return `${ReservedCnxName.PREFIX}clamp_enum_field_${backingType}`;
  }

  /**
   * ADR-034: an enum's member values as runs of consecutive values, the
   * table every clamp into the enum reads, `cnx_enum_runs_Mode`. No ADR-044
   * helper starts `cnx_enum_`.
   */
  static enumRunsTable(enumCName: string): string {
    return `${ReservedCnxName.PREFIX}enum_runs_${enumCName}`;
  }

  /**
   * ADR-049 (#1414): the load of an atomic value wider than the target's
   * word, by its C type, `cnx_atomic_load_uint64_t`; a C type of more than
   * one word (`unsigned long long`) is joined by underscores
   */
  static atomicLoadHelper(cType: string): string {
    return `${ReservedCnxName.PREFIX}atomic_load_${cType.trim().split(/\s+/).join("_")}`;
  }

  /** #2207: the copy every string written from another string goes through, `cnx_string_copy` */
  static readonly STRING_COPY_HELPER = `${ReservedCnxName.PREFIX}string_copy`;

  /**
   * A concatenation part's local: how many chars the buffer already holds,
   * so the part is copied after them (`cnx_used`)
   */
  static readonly STRING_USED_LENGTH = `${ReservedCnxName.PREFIX}used`;

  /** The parameter a function that fills a string buffer takes it as (`cnx_return`) */
  static readonly RETURN_BUFFER = `${ReservedCnxName.PREFIX}return`;

  /** ADR-058: the C helpers a length known only at run time is written with */
  static readonly VALUE_BIT_LENGTH_HELPER = `${ReservedCnxName.PREFIX}value_bit_length`;
  static readonly VALUE_CHAR_COUNT_HELPER = `${ReservedCnxName.PREFIX}value_char_count`;
  static readonly VALUE_CHAR_COUNT_SIGNED_HELPER = `${ReservedCnxName.PREFIX}value_char_count_signed`;

  /**
   * ADR-072 ruling 15: the C layout field of a register member named with a
   * C or C++ keyword, `cnx__default`. The ruling spells it with the reserved
   * prefix and a second underscore, so it cannot meet a qualified user name,
   * which never starts `cnx_` (E0202), nor any other invented name here
   */
  static registerKeywordField(memberName: string): string {
    return `${ReservedCnxName.PREFIX}_${memberName}`;
  }

  /**
   * ADR-063 part 2: a generated header's include guard, `CNX_SRC_MOTOR_H` for
   * the path stem `SRC_MOTOR`. Upper case by C convention, which is why the
   * prefix is reserved whatever its case
   */
  static includeGuard(pathStem: string): string {
    return `${ReservedCnxName.PREFIX.toUpperCase()}${pathStem}_H`;
  }

  /**
   * ADR-029: the function cnx writes in the type a place takes, to call a
   * function whose C type spells a number another way,
   * `cnx_forward_millis_as_unsigned_int`. `numbers` is each number of the
   * place's type as its compiler names it, the result's first: a type of
   * more than one word is joined by underscores, and two types by `_and_`,
   * which no C type's words hold, so one name has one body. A function with
   * no number in its type is never forwarded.
   */
  static forwardingFunction(
    calleeCName: string,
    numbers: readonly string[],
  ): string {
    const spelled = numbers
      .map((number) => number.trim().split(/\s+/).join("_"))
      .join("_and_");
    return `${ReservedCnxName.PREFIX}forward_${calleeCName}_as_${spelled}`;
  }

  /**
   * ADR-029: a parameter of a forwarding function, by its place in the list
   * from 1, `cnx_parameter_1`. The place's own names are a header's, and one
   * of them may be the name of the function it calls.
   */
  static forwardedParameter(position: number): string {
    return `${ReservedCnxName.PREFIX}parameter_${position}`;
  }

  /** #1668: a single-evaluation saturating cast, `cnx_cast_sat_f32_u8` */
  static castHelper(sourceType: string, targetType: string): string {
    return `${ReservedCnxName.PREFIX}cast_sat_${sourceType}_${targetType}`;
  }
}

export default ReservedCnxName;
