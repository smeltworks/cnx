import type TBoundedOperation from "../../types/TBoundedOperation";
import type TOverflowBehavior from "../../types/TOverflowBehavior";
import OverflowBehaviorUtils from "../../utils/OverflowBehaviorUtils";
import OverflowOperation from "../../utils/OverflowOperation";
import ReservedCnxName from "../../utils/ReservedCnxName";
import TypeCheckUtils from "../../utils/TypeCheckUtils";
import ClampTypes from "./ClampTypes";
import type IClampTypeInfo from "../../types/IClampTypeInfo";
import type IPlannedOverflowHelper from "../../types/IPlannedOverflowHelper";

/**
 * ADR-044: the overflow helper an operation of an integer type calls, from
 * `OverflowOperation`'s rule, or null for plain C
 */
class OverflowHelper {
  /**
   * `divisor` is the right operand's value when it is known at compile time,
   * else null (`OverflowOperation.of`). Under `debugMode` every operation
   * panics on overflow, `wrap` included (#2408).
   */
  static of(
    declared: TOverflowBehavior,
    operator: string,
    cnxType: string,
    divisor: number | null,
    debugMode: boolean,
  ): IPlannedOverflowHelper | null {
    const behavior = OverflowBehaviorUtils.underDebug(declared, debugMode);
    if (!TypeCheckUtils.isInteger(cnxType)) return null;
    const operation = OverflowOperation.of(
      operator,
      TypeCheckUtils.isSigned(cnxType),
      behavior,
      divisor,
    );
    return OverflowHelper.planned(behavior, operation, cnxType);
  }

  /**
   * ADR-034: the helper a whole-bitmap `operator` calls, or null for plain
   * C. A bitmap takes no modifier (E0955), so it has ADR-044's default,
   * `clamp`: its `+ - *` saturate at its width, as its unsigned integer's
   * do, and panic under `--debug`.
   */
  static ofBitmap(
    operator: string,
    bitWidth: number,
  ): IPlannedOverflowHelper | null {
    // An unsigned `/` or `%` calls no helper, whatever its divisor
    const operation = OverflowOperation.of(operator, false, "clamp", null);
    return OverflowHelper.planned(
      "clamp",
      operation,
      ClampTypes.ofBitmapWidth(bitWidth),
    );
  }

  /**
   * A unary `-`'s helper (#2418). `operand` is its value when known at
   * compile time, else null (`OverflowOperation.ofNegation`).
   */
  static ofNegation(
    declared: TOverflowBehavior,
    cnxType: string,
    bitWidth: number,
    operand: number | null,
    debugMode: boolean,
  ): IPlannedOverflowHelper | null {
    const behavior = OverflowBehaviorUtils.underDebug(declared, debugMode);
    if (!TypeCheckUtils.isInteger(cnxType)) return null;
    const operation = OverflowOperation.ofNegation(
      TypeCheckUtils.isSigned(cnxType),
      operand,
      -(2 ** (bitWidth - 1)),
    );
    return OverflowHelper.planned(behavior, operation, cnxType);
  }

  /**
   * ADR-044 (#2602): the helper that narrows a value of `cnxType` into a
   * `clamp(low, high)` or a `wrap(low, high)`, `cnx_clamp_bounds_u8`. It
   * panics under no `--debug`: what a bounded place does there is #2602's
   * read-and-panic step, not this one.
   */
  static ofBounds(
    behavior: TOverflowBehavior,
    cnxType: string,
  ): IPlannedOverflowHelper {
    const types = ClampTypes.of(cnxType);
    return {
      name: ReservedCnxName.overflowHelper(behavior, "bounds", types.cnxType),
      behavior,
      operation: "bounds",
      cnxType: types.cnxType,
      types,
    };
  }

  /**
   * ADR-044 (#2602): an operation over `wrap(low, high)` operands,
   * `cnx_wrap_bounds_add_u8`, which computes the exact value and wraps it
   * into the bounds: in a wider type (`ClampTypes.wideFor`), or at 64 bits
   * by residues modulo the span
   */
  static ofBoundedOperation(
    operation: TBoundedOperation,
    cnxType: string,
  ): IPlannedOverflowHelper {
    const types = ClampTypes.of(cnxType);
    const name = `bounds_${operation}`;
    return {
      name: ReservedCnxName.overflowHelper("wrap", name, types.cnxType),
      behavior: "wrap",
      operation: name,
      cnxType: types.cnxType,
      types,
      reduces: {
        operation,
        wide: ClampTypes.wideFor(types.cnxType, operation),
      },
    };
  }

  private static planned(
    behavior: TOverflowBehavior,
    operation: string | undefined,
    type: string | IClampTypeInfo,
  ): IPlannedOverflowHelper | null {
    if (operation === undefined) return null;
    const types = typeof type === "string" ? ClampTypes.of(type) : type;
    return {
      name: ReservedCnxName.overflowHelper(behavior, operation, types.cnxType),
      behavior,
      operation,
      cnxType: types.cnxType,
      types,
    };
  }
}

export default OverflowHelper;
