import IForkPolicyReading from "./IForkPolicyReading";

/**
 * The result of one `ForkTrust.run`: what every place reads as, the places
 * that do not hold, and the exit code the entry returns.
 */
interface IForkTrustOutcome {
  readonly readings: IForkPolicyReading[];
  /** The places whose policy is not the required one; empty means held */
  readonly open: IForkPolicyReading[];
  /** 1 while any place is open, 0 when all hold */
  readonly exitCode: number;
}

export default IForkTrustOutcome;
