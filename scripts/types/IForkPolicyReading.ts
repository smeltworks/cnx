import IForkPolicyPlace from "./IForkPolicyPlace";

/** What one place's fork-PR workflow approval policy was read as. */
interface IForkPolicyReading {
  readonly place: IForkPolicyPlace;
  /** The reported policy, or undefined when the response carried none */
  readonly policy: string | undefined;
}

export default IForkPolicyReading;
