import type IArrayTypedef from "../types/IArrayTypedef";

type TSizes = ReadonlyArray<number | string>;

/** How a shape's sizes divide between a declaration and its array typedef (#1609) */
class ArrayTypedefShape {
  /**
   * The sizes of `dimensions` that are not the typedef's own, which its name
   * holds: the `2` of a `sensors_t[2]`. All of them for no such typedef.
   */
  static writtenBefore(
    dimensions: TSizes,
    arrayTypedef: IArrayTypedef | undefined,
  ): TSizes {
    return ArrayTypedefShape.leading(
      dimensions,
      arrayTypedef?.dimensions.length ?? 0,
    );
  }

  /** The typedef's own sizes that subscripts have taken: `sensors[1]`'s `3` */
  static taken(
    dimensions: TSizes,
    arrayTypedef: IArrayTypedef | undefined,
  ): TSizes {
    return ArrayTypedefShape.leading(
      arrayTypedef?.dimensions ?? [],
      dimensions.length,
    );
  }

  /** The sizes before the last `inner` of them */
  private static leading(sizes: TSizes, inner: number): TSizes {
    return sizes.slice(0, Math.max(sizes.length - inner, 0));
  }
}

export default ArrayTypedefShape;
