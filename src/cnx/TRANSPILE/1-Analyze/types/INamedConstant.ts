import type ISourceSite from "../../../types/ISourceSite";

/** A function or an enum's member, named where a variable may stand */
interface INamedConstant {
  /** `missing member`: `Color.NOPE`, which names one its enum does not have */
  readonly kind: "function" | "enum member" | "missing member";
  /** How many of the chain's operations follow the name: one in `Panel.draw.x` */
  readonly opsAfter: number;
  readonly declaredAt: ISourceSite | undefined;
}

export default INamedConstant;
