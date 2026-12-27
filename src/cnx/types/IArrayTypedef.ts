/**
 * The typedef a header names an array of a struct with no name by, `typedef
 * struct { ... } sensors_t[3];` (#1609): the one name C has for the type,
 * since its element has none to spell
 */
interface IArrayTypedef {
  /** The typedef a value was declared by, outermost: `sensors_t` */
  readonly name: string;
  /** Every dimension that name holds, leading first */
  readonly dimensions: ReadonlyArray<number | string>;
}

export default IArrayTypedef;
