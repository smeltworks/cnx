/**
 * Issue #579 / Issue #1100: Shared subscript classifier for array vs bit access
 *
 * Its one caller is the operand typer (`OperandTyper.subscriptOf`), which
 * classifies every subscript it walks, for an assignment target and an
 * expression alike; the assignment classifier and the postfix render read
 * the kind off the typer's step (#1668, C12 and review).
 *
 * The classification rule is:
 * 1. Unknown type -> array element or slice (the safety default; a register
 *    member with no type is a bit range)
 * 2. Array or string -> array access
 * 3. A rejected value -> not indexable, with the reason stored on the step
 *    (#1609: an enum, a whole bitmap, a C string, a handle, a struct, a bool,
 *    a char and a one-bit field take no subscript; ADR-007 gives bits to a
 *    wider bit-field, with ADR-034's carve-out for an enum-typed bitmap field)
 * 4. A register member -> bit manipulation (ADR-004)
 * 5. An integer or a float scalar (a value with cnx bits) -> bit manipulation
 * 6. A value whose subscript C or C++ reads -> array access
 * 7. Any other value whose type cnx cannot read -> bit manipulation (ADR-024:
 *    a header macro may name an integer cnx does not recognize)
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
import TPointerOrStruct from "../types/TPointerOrStruct";
import TypeCheckUtils from "./TypeCheckUtils";

/**
 * The facts the classifier reads, all decided by the operand typer
 * (`OperandTyper.subscriptedShape`), so the classifier never re-derives them.
 */
interface ISubscriptType {
  readonly isArray: boolean;
  readonly isString: boolean;
  readonly category: TEssentialCategory;
  readonly bitWidth: number | null;
  readonly bitmapTypeName: string | null;
  /** The value has bits an integer or float subscript can index */
  readonly hasBits: boolean;
  /** A C string, an opaque handle or a struct, whole */
  readonly pointerOrStruct: TPointerOrStruct | null;
  /** C or C++ reads this value's subscript (`takesCSubscript`) */
  readonly cSubscript: boolean;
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
  isRegisterAccess: boolean;
  /** Whether the value is a bitmap field or a header bit-field */
  isBitField: boolean;
  /** Whether the bit-field is a bitmap's field and not a header's */
  isBitmapField: boolean;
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
   * A subscript on a scalar `bool` or `char` classifies as `not_indexable`
   * with reason `no_bits`, which E0856 reads. A bit-field wider than one bit
   * is bit-indexed whether it is an integer or an enum-typed bitmap field
   * (ADR-034); a C struct's enum-typed bit-field is an enum value and takes
   * no subscript (ADR-007).
   *
   * @param ctx - Classification context with type info and subscript count
   * @returns The subscript kind and, when rejected, its reason
   */
  static classify(ctx: ISubscriptContext): ISubscriptDecision {
    const arrayKind = (): ISubscriptDecision => ({
      // An array's length of 1 is the element itself, never a one-element array
      kind: ctx.length === 1 ? "array_element" : "array_slice",
      rejection: null,
    });
    if (ctx.typeInfo === null) {
      return ctx.isRegisterAccess
        ? { kind: "bit_range", rejection: null }
        : arrayKind();
    }
    if (SubscriptClassifier.isArrayAccess(ctx.typeInfo)) {
      return arrayKind();
    }
    const rejection = SubscriptClassifier.rejectionOf(
      ctx.typeInfo,
      ctx.isBitField,
      ctx.isBitmapField,
    );
    if (rejection !== null) return { kind: "not_indexable", rejection };
    // Register members are bits (ADR-004) once they are not a rejected type:
    // an enum or bitmap member is rejected above, not turned into bits
    if (ctx.isRegisterAccess) return { kind: "bit_range", rejection: null };
    if (ctx.typeInfo.hasBits) return { kind: "bit_range", rejection: null };
    if (ctx.typeInfo.cSubscript) return arrayKind();
    return { kind: "bit_range", rejection: null };
  }

  /** The diagnostic code that owns a rejection reason, decided in one place */
  private static readonly ERROR_CODES: Readonly<
    Record<TSubscriptRejection, "E0856" | "E0883" | "E0925">
  > = {
    cstring: "E0925",
    handle: "E0925",
    struct: "E0925",
    enum: "E0925",
    bitmap: "E0883",
    no_bits: "E0856",
  };

  /** Which rule reports a rejected subscript */
  static errorCodeOf(
    rejection: TSubscriptRejection,
  ): "E0856" | "E0883" | "E0925" {
    return SubscriptClassifier.ERROR_CODES[rejection];
  }

  /**
   * Why a non-array value takes no subscript, or null when it is bit-indexed.
   * ADR-007 gives bits only to an integer, a float, a register member and a
   * bit-field wider than one bit; ADR-034 allows an enum-typed bitmap field's
   * bit read. A whole bitmap is E0883's; a bool, char or one-bit field is
   * E0856's, so both are reported by their own rules.
   */
  private static rejectionOf(
    t: ISubscriptType,
    isBitField: boolean,
    isBitmapField: boolean,
  ): TSubscriptRejection | null {
    // ADR-007: an enum takes no subscript, whether a variable, field, array
    // element or member. ADR-034 keeps a bitmap field typed by an enum's bit
    // read; a C struct's enum-typed bit-field has no such carve-out.
    if (t.category === "enum" && !(isBitField && isBitmapField)) return "enum";
    if (isBitField) {
      const width = t.bitWidth ?? 1;
      return SubscriptClassifier.fieldDepthLimit(width) > 0 ? null : "no_bits";
    }
    if (t.hasBits) return null;
    if (t.category === "boolean" || t.category === "character") {
      return "no_bits";
    }
    if (t.bitmapTypeName !== null) return "bitmap";
    if (t.pointerOrStruct !== null) return t.pointerOrStruct;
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
   * float one more, for a bit index. A `bool` or `char` gets its array
   * dimensions only: a scalar `bool` or `char` takes no bit index, which
   * `rejectionOf` decides as `no_bits` and E0856 reads from the step
   * (owner ruling #2354, ADR-045).
   */
  static depthLimit(baseType: string, dimensions: number): number | null {
    if (
      TypeCheckUtils.isInteger(baseType) ||
      TypeCheckUtils.isFloat(baseType)
    ) {
      return dimensions + 1;
    }
    return (baseType === "bool" || baseType === "char") && dimensions > 0
      ? dimensions
      : null;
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
