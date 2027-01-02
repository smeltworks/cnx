/** One place GitHub holds a fork-PR workflow approval policy. */
interface IForkPolicyPlace {
  /** What the report calls it */
  readonly name: string;
  /** The REST path of its approval policy */
  readonly path: string;
}

export default IForkPolicyPlace;
