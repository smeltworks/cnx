import type IBaseSymbol from "./IBaseSymbol";
import type IBitmapFieldSymbol from "./IBitmapFieldSymbol";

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
   * Fields, each a symbol carrying its own span and identity (#1318).
   * Keyed by bare field name, which is how every consumer looks one up.
   */
  readonly fields: ReadonlyMap<string, IBitmapFieldSymbol>;

  /**
   * Each field declared under a name an earlier field of this bitmap already
   * has, in source order (#2584). `fields` keeps the first declaration of a
   * name, so a repeat has nowhere else to be recorded: it used to replace the
   * first in the map, and the first field's bits vanished from the layout.
   * Every one is an error (ADR-034), and its bits still count toward the
   * bitmap's width, since the source declares them.
   */
  readonly repeatedFields: readonly IBitmapFieldSymbol[];
}

export default IBitmapSymbol;
