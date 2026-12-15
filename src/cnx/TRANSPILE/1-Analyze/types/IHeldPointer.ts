/** A C pointer a value holds: how a message names it, and what C declares */
interface IHeldPointer {
  /** `Dev handle`, or `C pointer (Dev *)` */
  readonly text: string;
  /** ADR-046: a `c_` variable, the one pointer cnx checks with C_NULL */
  readonly nullable: boolean;
  /** The handle's type, or the header variable */
  readonly declared: string;
}

export default IHeldPointer;
