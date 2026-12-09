import type IPlannedBitmapWidth from "./IPlannedBitmapWidth";

/**
 * ADR-034: a binary level or a `~` whose operations are whole-bitmap
 * operations, each computed at `width`. A level's links from `from` on are
 * (`WholeBitmapOperation.linksOf`); a `~`'s `from` is 0.
 */
interface IPlannedWholeBitmapOperation {
  readonly width: IPlannedBitmapWidth;
  readonly from: number;
}

export default IPlannedWholeBitmapOperation;
