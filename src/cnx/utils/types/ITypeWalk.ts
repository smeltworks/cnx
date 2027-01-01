import type ITypeLayers from "./ITypeLayers";

/** A C type followed through its typedefs: how deep, and to what */
interface ITypeWalk {
  readonly depth: number;
  /** The type its last pointer points to, which is no pointer */
  readonly innermost: ITypeLayers;
}

export default ITypeWalk;
