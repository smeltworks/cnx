import TYPE_MAP from "./types/TYPE_MAP";
import WIDER_TYPE_MAP from "./types/WIDER_TYPE_MAP";
import TYPE_LIMITS from "./types/TYPE_LIMITS";
import type IClampTypeInfo from "../../types/IClampTypeInfo";
import type TBoundedOperation from "../../types/TBoundedOperation";
import invariant from "../../utils/invariant";

/** The C types an overflow helper for a cnx type is written in */
class ClampTypes {
  /**
   * Resolve type information for a cnx type
   */
  static resolve(cnxType: string): IClampTypeInfo | null {
    const cType = TYPE_MAP[cnxType];
    const widerType = WIDER_TYPE_MAP[cnxType] || cType;
    const maxValue = TYPE_LIMITS.TYPE_MAX[cnxType];
    const minValue = TYPE_LIMITS.TYPE_MIN[cnxType];

    if (!cType || !maxValue) {
      return null;
    }

    const isUnsigned = cnxType.startsWith("u");
    // For signed types narrower than i64, use wider arithmetic to avoid UB (Issue #94)
    const useWiderArithmetic =
      !isUnsigned && widerType !== cType && cnxType !== "i64";

    return {
      cType,
      widerType,
      maxValue,
      minValue,
      cnxType,
      isUnsigned,
      useWiderArithmetic,
    };
  }

  /**
   * ADR-034: the information of the unsigned integer a whole bitmap's value
   * is, by the bitmap's width, so a `bitmap8` and a `u8` saturate through
   * one helper. A `bitmap24` has no integer type of its width: it is a
   * `uint32_t` whose largest value is its 24 bits', named `u24`.
   */
  static ofBitmapWidth(bitWidth: number): IClampTypeInfo {
    if (bitWidth !== 24) return ClampTypes.of(`u${bitWidth}`);
    return { ...ClampTypes.of("u32"), maxValue: "0xFFFFFFU", cnxType: "u24" };
  }

  /**
   * ADR-044 (#2602): the type an operation of `cnxType` over
   * `wrap(low, high)` operands computes its exact value in, wide enough for
   * it and for the span; null at 64 bits, which no standard C type is wider
   * than. A quotient or a remainder is no larger than its dividend, but for
   * a signed `MIN / -1`, which the wider type holds too.
   */
  static wideFor(
    cnxType: string,
    operation: TBoundedOperation,
  ): IClampTypeInfo | null {
    const bits = Number(cnxType.slice(1));
    if (bits === 64) return null;
    if (operation !== "mul") return ClampTypes.of(bits === 32 ? "i64" : "i32");
    if (bits === 8) return ClampTypes.of("i32");
    if (bits === 32 && cnxType.startsWith("u")) return ClampTypes.of("u64");
    return ClampTypes.of("i64");
  }

  /** An integer type's information, which every integer type has */
  static of(cnxType: string): IClampTypeInfo {
    const info = ClampTypes.resolve(cnxType);
    invariant(info !== null, `${cnxType} is an integer type`);
    return info;
  }
}

export default ClampTypes;
