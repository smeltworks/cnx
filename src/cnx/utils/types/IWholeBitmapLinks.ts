/**
 * ADR-034: the links of one binary level that are whole-bitmap operations.
 * A level `a op b op c` is computed left to right, one link per operator;
 * each link from `from` on reads a value of `bitmap`, and so is computed at
 * its width.
 */
interface IWholeBitmapLinks {
  /** The bitmap whose width the links are computed at */
  readonly bitmap: string;
  /** The index of the first operator whose link is a whole-bitmap operation */
  readonly from: number;
}

export default IWholeBitmapLinks;
