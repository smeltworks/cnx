import type IOperandType from "./IOperandType";
import type TValueSite from "./TValueSite";

/** A value's innermost site, and the site that encloses that one (#1991) */
interface IValueSite {
  readonly site: TValueSite;
  /** Null at a statement's outermost value */
  readonly outer: IValueSite | null;
  /**
   * The type the site lands a value in, decided once by 2.1 (#1754): a
   * declaration's or a return's type as it is written, an assignment
   * target's, a cnx callee's parameter's, a struct field's. Null where the
   * site sets no type -- a target, an index, a comparison operand -- and
   * where 2.1 settles none: a declaration's, a return's or an assignment
   * target's string or callback type as written, a C callee's parameter, a
   * struct it cannot see. A cnx parameter is typed from its declaration,
   * a string or callback parameter included.
   */
  readonly destination: IOperandType | null;
}

export default IValueSite;
