import CNX_TO_C_TYPE_MAP from "./constants/TypeMappings";
import invariant from "./invariant";

const UNSIGNED = ["u8", "u16", "u32", "u64"];

/**
 * The unsigned integer that backs a bitmap (ADR-034), which it converts and
 * is accessed as, from the C type 1.3 gave it (`bitmapBackingType`)
 */
class BitmapBacking {
  /** The backing integer of `bitmap`: its cnx name and its C type */
  static integerOf(
    bitmap: string,
    bitmapBackingType: ReadonlyMap<string, string>,
  ): { readonly typeName: string; readonly cType: string } {
    const cType = bitmapBackingType.get(bitmap);
    const typeName = UNSIGNED.find((name) => CNX_TO_C_TYPE_MAP[name] === cType);
    invariant(
      typeName !== undefined && cType !== undefined,
      `a bitmap's backing type is an unsigned integer ('${cType}')`,
    );
    return { typeName, cType };
  }
}

export default BitmapBacking;
