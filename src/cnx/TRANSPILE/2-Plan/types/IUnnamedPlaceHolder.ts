import type TUnnamedPathStep from "./TUnnamedPathStep";

/**
 * The nearest place enclosing an unnamed place whose type C names (#2602):
 * `box` for `box.items[i].pairs`, where `Box` is a typedef and `items` and
 * `pairs` are declared with unnamed struct types.
 */
interface IUnnamedPlaceHolder {
  /** The holder's C type, `struct Tag` for a tag with no typedef */
  readonly cType: string;
  /** How many of the target's operations reach the holder */
  readonly ops: number;
  /** One step per operation, from the holder to the place */
  readonly path: readonly TUnnamedPathStep[];
}

export default IUnnamedPlaceHolder;
