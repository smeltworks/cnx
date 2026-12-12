import type IBaseSymbol from "./IBaseSymbol";
import type IBitmapFieldSymbol from "./IBitmapFieldSymbol";
import type IRepeatedBitmapField from "../IRepeatedBitmapField";

/**
 * Symbol representing a bitmap type definition.
 */
interface IBitmapSymbol extends IBaseSymbol {
  /** Discriminator narrowed to "bitmap" */
  readonly kind: "bitmap";

  /** Backing integer type (e.g., "u8", "u32") */
  readonly backingType: string;

  /** Total bit width of the bitmap */
  readonly bitWidth: number;

  /**
   * The bits its fields declare: every field's width added up, a repeated
   * name's included, since the source declares those bits too (#2584).
   * 1.3 Declare counts them as it lays the fields out; 2.1 Analyze compares
   * this with `bitWidth` (E0893) rather than adding the widths up again.
   */
  readonly declaredFieldBits: number;

  /**
   * Fields, each a symbol carrying its own span and identity (#1318).
   * Keyed by bare field name, which is how every consumer looks one up.
   */
  readonly fields: ReadonlyMap<string, IBitmapFieldSymbol>;

  /**
   * Each field declared under a name an earlier field of this bitmap already
   * has, in source order, paired with that first field (#2584). `fields`
   * keeps the first declaration of a name, so a repeat has nowhere else to be
   * recorded: it used to replace the first in the map, and the first field's
   * bits vanished from the layout. Every one is an error (E0953, ADR-034),
   * and its bits still count in `declaredFieldBits`, since the source
   * declares them.
   */
  readonly repeatedFields: readonly IRepeatedBitmapField[];
}

export default IBitmapSymbol;
