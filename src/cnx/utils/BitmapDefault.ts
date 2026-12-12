import type ICodeGenSymbols from "../types/ICodeGenSymbols";
import EnumZeroValue from "./EnumZeroValue";

/**
 * ADR-034 (#2583): what a bitmap declared with no initializer holds. Each
 * enum-typed field holds its enum's default, the value an enum variable of it
 * gets (`EnumZeroValue`, ADR-017), and every other bit is 0. Null when that
 * is 0, so the aggregate zero is already the default.
 */
class BitmapDefault {
  static of(
    symbols: Pick<ICodeGenSymbols, "bitmapFields" | "enumMembers">,
    bitmapName: string,
  ): string | null {
    let bits = 0;
    for (const field of symbols.bitmapFields.get(bitmapName)?.values() ?? []) {
      if (field.enumType == null) continue;
      const value = EnumZeroValue.valueOf(symbols, field.enumType) ?? 0;
      bits += value * 2 ** field.offset;
    }
    return bits === 0 ? null : `0x${bits.toString(16).toUpperCase()}U`;
  }
}

export default BitmapDefault;
