import type TType from "../TType";
import type TConstExpr from "../TConstExpr";
import type TOverflowBehavior from "../TOverflowBehavior";
import type IOverflowBounds from "../IOverflowBounds";
import type TNameMove from "../TNameMove";

/**
 * Metadata for a function parameter.
 */
interface IParameterInfo {
  /** Parameter name */
  readonly name: string;

  /**
   * #1290: the C identifier the parameter is emitted under -- its frame's
   * settled declaration's (`ILocalDeclaration.emittedName`), copied on by 1.4
   * Resolve, so the `.h` prototype reads the answer the `.c` signature and
   * every use in the body read. ADR-057: one that shadows a file-scope name is
   * `<function>__<name>`. Null until 1.4 settles it.
   */
  readonly emittedName: string | null;

  /**
   * #1643 review: why it is emitted under a name other than its own, settled
   * with that name (`ILocalDeclaration.nameMoves`) and copied on beside it by
   * 1.4, so the comment above the definition cites the reason 1.4 decided.
   * Empty until 1.4 settles it, and when it keeps its own name.
   */
  readonly nameMoves: ReadonlyArray<TNameMove>;

  /** Parameter type */
  readonly type: TType;

  /** Whether this parameter is const */
  readonly isConst: boolean;

  /**
   * ADR-044: the parameter's `clamp` or `wrap`, written or the default. A
   * parameter takes the modifier as a variable does, so its arithmetic in the
   * body follows it (#2602).
   */
  readonly overflowBehavior: TOverflowBehavior;
  /**
   * ADR-044: the bounds its `clamp(low, high)` or `wrap(low, high)` carries;
   * null for a bare modifier or none. Required, as the behavior beside it is,
   * so a site that builds one cannot lose them (#2602).
   */
  readonly overflowBounds: IOverflowBounds | null;

  /** Whether this parameter is an array */
  readonly isArray: boolean;

  /** Array dimensions if isArray is true */
  readonly arrayDimensions?: ReadonlyArray<number | string>;
  /**
   * #1175: each dimension as written, index-aligned with the dimensions --
   * null where 1.3 already knew the size (a literal, arithmetic over literals,
   * an unsized `[]`). 1.4 Resolve settles the rest from this, never from
   * source text.
   */
  readonly arrayDimensionExprs?: ReadonlyArray<TConstExpr | null>;

  /**
   * ADR-030 / #1722: the parameter's type is an opaque (incomplete) C type, so
   * it is held through a pointer -- for an array, each element is. Decided
   * once, by 1.4 Resolve, which knows which typedefs never received a body;
   * the `.c` signature, its call sites and the `.h` prototype all read this
   * stamp rather than asking the type again, so they cannot disagree.
   */
  readonly isOpaqueHandle?: boolean;

  /**
   * ADR-072: the parameter's type is a register type, so it is held through a
   * pointer to that type's layout. Decided once, by 1.4 Resolve, which first
   * knows the program's register types; the `.c` signature, its call sites
   * and the `.h` prototype all read this stamp.
   */
  readonly isRegister?: boolean;

  /**
   * The parameter's type is a C function type (`typedef uint8_t
   * Handler(int32_t);`), which C reads as a pointer to the function. No
   * qualifier is written on it, since one would qualify the function type
   * itself, which C leaves undefined (C11 6.7.3p9). Decided once, by 1.4
   * Resolve, from the header reading it settles the type with; the prototype,
   * its callback typedef and the `.h` all read this stamp.
   */
  readonly isCFunctionType?: boolean;
}

export default IParameterInfo;
