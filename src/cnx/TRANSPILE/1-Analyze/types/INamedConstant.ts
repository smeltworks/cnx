import type ISourceSite from "../../../types/ISourceSite";

/** A function or an enum's member, named where a variable may stand */
interface INamedConstant {
  readonly kind: "function" | "enum member";
  /** How many of the chain's operations follow the name: one in `Panel.draw.x` */
  readonly opsAfter: number;
  readonly declaredAt: ISourceSite | undefined;
}

export default INamedConstant;
