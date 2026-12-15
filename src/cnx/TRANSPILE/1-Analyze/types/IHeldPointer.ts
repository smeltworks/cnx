/** A C pointer a value holds: how a message names it, and what C declares */
interface IHeldPointer {
  /** `Dev handle`, or `C pointer (Dev *)` */
  readonly text: string;
  /**
   * Who holds it: an ADR-046 `c_` variable, the one pointer cnx checks with
   * C_NULL; a value cnx holds, never null; or a header's variable, C's
   */
  readonly holder: "nullable" | "cnx" | "header";
  /** The handle's type, or the header variable */
  readonly declared: string;
}

export default IHeldPointer;
