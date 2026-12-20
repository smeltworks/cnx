/**
 * ADR-051's built-in names, `safe_div` and `safe_mod`, and the operation
 * each names. A module of its own so the operand typer can type a call's
 * result: `SafeDivision`, which types the call's arguments, reads the typer.
 */
import type TSafeDivisionName from "../types/TSafeDivisionName";

const OPERATIONS: Readonly<Record<TSafeDivisionName, "div" | "mod">> = {
  safe_div: "div",
  safe_mod: "mod",
};

class SafeDivisionName {
  /** Whether `name` is one of ADR-051's built-ins */
  static isName(name: string): name is TSafeDivisionName {
    return Object.hasOwn(OPERATIONS, name);
  }

  /** The helper family a call is written through: `cnx_safe_div_*` or `cnx_safe_mod_*` */
  static operationOf(name: TSafeDivisionName): "div" | "mod" {
    return OPERATIONS[name];
  }
}

export default SafeDivisionName;
