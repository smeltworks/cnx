/**
 * Issue #579 / Issue #1100: Shared subscript classifier for array vs bit access
 *
 * Its one caller is the operand typer (`OperandTyper.subscriptOf`), which
 * classifies every subscript it walks, for an assignment target and an
 * expression alike; the assignment classifier and the postfix render read
 * the kind off the typer's step (#1668, C12 and review).
 *
 * The classification rule is:
 * 1. A register member -> bit manipulation (ADR-004; ADR-034's E0883 still
 *    rejects bracket indexing a bitmap when the bitmap's fields are known)
 * 2. If isArray or isString -> array access
 * 3. A bit-field wider than one bit -> bit manipulation (ADR-034)
 * 4. An integer or a float -> bit manipulation
 * 5. A value whose subscript C or C++ reads -> array access
 * 6. Anything else -> not indexable, with the reason stored on the step
 *    (#1609: ADR-007 gives bits only to an integer, a float and a bit-field,
 *    not to every scalar the old default branch caught)
 *
 * This rule is identical for parameters and local variables. ADR-006 requires
 * array parameters to use explicit array syntax (`u8[8] buf`), which sets
 * isArray on the parameter's type info exactly like a local array declaration
 * does. A scalar-typed parameter (no array brackets) is therefore classified
 * the same way a scalar local variable is: bit manipulation (ADR-007 — "Any
 * integer type can be indexed to access individual bits", with no carve-out
 * for parameters).
 *
 * Issue #1100: A prior version of this classifier treated ANY function
 * parameter without explicit array syntax as array access (`isParameter &&
 * !isArray -> array`), added in #579 to support buffer-style parameters
 * declared without brackets (e.g. `void fillBuffer(u8 buf)`). That blanket
 * rule was a divergent decision path from local-variable classification: it
 * silently broke ADR-007 bit-indexing for scalar parameters (`u32 v; ...
 * v[4]` inside a function became `v[4]` array-subscript C code on a pointer
 * instead of a shift-and-mask bit read), producing invalid/incorrect C
 * for the extremely common embedded pattern of reading a bit out of a
 * hardware-register-shaped scalar parameter. Buffer-style parameters must now
 * use explicit array syntax (`u8[N] buf`), which was already the ADR-006
 * documented and supported spelling — see tests/params/param-array-indexing.test.cnx.
 */
import TSubscriptKind from "../types/TSubscriptKind";
import TSubscriptRejection from "../types/TSubscriptRejection";
import TEssentialCategory from "../types/TEssentialCategory";
import TypeCheckUtils from "./TypeCheckUtils";

/**
 * The facts the classifier reads, all decided by the operand typer
 * (`OperandTyper.subscriptedShape`), so the classifier never re-derives them.
 */
interface ISubscriptType {
  readonly isArray: boolean;
  readonly isString?: boolean;
  readonly category: TEssentialCategory;
  readonly bitWidth: number | null;
  /** The value's type spelling, for `cstring` */
  readonly baseType: string;
  readonly bitmapTypeName?: string | null;
  readonly structTypeName?: string | null;
  readonly handleTypeName?: string | null;
  /** C or C++ reads this value's subscript (`takesCSubscript`) */
  readonly cSubscript?: boolean;
}

/**
 * Context needed for subscript classification
 */
interface ISubscriptContext {
  /** Type information for the variable being subscripted, null if unknown */
  typeInfo: ISubscriptType | null;
  /**
   * The subscript's folded length, null when it does not fold. `x[a]` is
   * `x[a, 1]` (ADR-007 §1), so it is never how many indexes were written.
   */
  length: number | null;
  /** Whether this is a register access (registers always use bit manipulation) */
  isRegisterAccess?: boolean;
  /** Whether the value is a bitmap field or a header bit-field */
  isBitField?: boolean;
}

/** What the subscript is, and why it is rejected when it is not indexable */
interface ISubscriptDecision {
  readonly kind: TSubscriptKind;
  readonly rejection: TSubscriptRejection | null;
}

/**
 * Classifies subscript operations as array or bit access.
 *
 * This class provides a single source of truth for determining whether
 * a subscript operation like `x[i]` or `x[a, b]` should be treated as
 * array element access or bit manipulation.
 */
class SubscriptClassifier {
  /**
   * Classify a subscript operation.
   *
   * A subscript on a scalar `bool` or `char` classifies as `not_indexable`,
   * though `depthLimit` gives neither a bit index: E0856 rejects it before
   * codegen asks. A bit-field wider than one bit is bit-indexed whether it is
   * an integer or an enum-typed bitmap field (ADR-034).
   *
   * @param ctx - Classification context with type info and subscript count
   * @returns The subscript kind and, when rejected, its reason
   */
  static classify(ctx: ISubscriptContext): ISubscriptDecision {
    // Register members are bits (ADR-004), including a member typed by a
    // bitmap: its bits are E0872's, while BitmapAccessAnalyzer reports E0883
    // when the bitmap's fields are known
    if (ctx.isRegisterAccess) return { kind: "bit_range", rejection: null };
    const arrayKind = (): ISubscriptDecision => ({
      // An array's length of 1 is the element itself, never a one-element array
      kind: ctx.length === 1 ? "array_element" : "array_slice",
      rejection: null,
    });
    if (SubscriptClassifier.isArrayAccess(ctx.typeInfo)) {
      return arrayKind();
    }
    const rejection = SubscriptClassifier.rejectionOf(
      ctx.typeInfo,
      ctx.isBitField === true,
    );
    if (rejection !== null) return { kind: "not_indexable", rejection };
    if (ctx.typeInfo?.cSubscript === true) return arrayKind();
    return { kind: "bit_range", rejection: null };
  }

  /**
   * Why a non-array value takes no subscript, or null when it is bit-indexed.
   * ADR-007 gives bits only to an integer, a float, a register member and a
   * bit-field wider than one bit; ADR-034 allows an enum-typed bitmap field's
   * bit read. A whole bitmap is E0883's; a bool, char or one-bit field is
   * E0856's, so both are reported by their own rules.
   */
  private static rejectionOf(
    t: ISubscriptType | null,
    isBitField: boolean,
  ): TSubscriptRejection | null {
    if (t === null) return null;
    if (isBitField) {
      const width = t.bitWidth ?? 1;
      return SubscriptClassifier.fieldDepthLimit(width) > 0 ? null : "no_bits";
    }
    if (
      t.category === "signed" ||
      t.category === "unsigned" ||
      t.category === "floating"
    ) {
      return null;
    }
    if (t.category === "boolean" || t.category === "character") {
      return "no_bits";
    }
    if (t.category === "enum") return "enum";
    if (t.bitmapTypeName != null) return "bitmap";
    if (t.baseType === "cstring") return "cstring";
    if (t.handleTypeName != null) return "handle";
    if (t.structTypeName != null) return "struct";
    // ADR-024: a header macro may name an integer cnx cannot read
    // (`typedef VENDOR_INT count_t`), so a category-none value with no known
    // non-integer shape keeps its bit index
    return null;
  }

  /**
   * Determine if a type should use array access semantics.
   *
   * Array access is used when:
   * - Type is explicitly an array (isArray: true) — including array
   *   parameters declared with explicit syntax, e.g. `u8[8] buf` (ADR-006)
   * - Type is a string (strings are char arrays)
   *
   * Parameters are NOT special-cased here (Issue #1100): whether a subscript
   * is array access or bit access depends solely on the declared type, the
   * same rule used for local variables. A scalar parameter without array
   * syntax is bit-indexable exactly like a scalar local variable (ADR-007).
   *
   * @param typeInfo - Type information, or null if unknown
   * @returns true if subscript should be treated as array access
   */
  static isArrayAccess(
    typeInfo: Pick<ISubscriptType, "isArray" | "isString"> | null,
  ): boolean {
    if (!typeInfo) {
      // Unknown type - default to array access for safety
      // This matches the expression path's fallback behavior
      return true;
    }

    // Explicit array or string -> array access
    if (typeInfo.isArray || typeInfo.isString) {
      return true;
    }

    // Otherwise it is a scalar; classify asks whether it is bit-indexable
    return false;
  }

  /**
   * How many subscripts a value of primitive type `baseType` with
   * `dimensions` array dimensions takes, or null when the base is not a
   * primitive this limit covers (a string, a struct, an enum, a bitmap).
   *
   * ADR-036 gives one subscript per dimension; ADR-007 gives an integer or a
   * float one more, for a bit index. A `bool` gets none: it is already a
   * single bit, so indexing it makes no sense (owner ruling, #2354). A `char`
   * gets none either: a bit index is a shift and a mask, which MISRA C:2012
   * Rule 10.1 forbids on a character (ADR-045).
   */
  static depthLimit(baseType: string, dimensions: number): number | null {
    if (
      TypeCheckUtils.isInteger(baseType) ||
      TypeCheckUtils.isFloat(baseType)
    ) {
      return dimensions + 1;
    }
    return baseType === "bool" || baseType === "char" ? dimensions : null;
  }

  /**
   * How many subscripts a bit-field of `width` bits takes, a bitmap's or a C
   * struct's: a 1-bit field is a single bit, so none; a wider one takes one
   * bit index, as a scalar does (ADR-007, ADR-034).
   */
  static fieldDepthLimit(width: number): number {
    return width === 1 ? 0 : 1;
  }
}

export default SubscriptClassifier;
