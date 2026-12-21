/**
 * A C pointer a value is or holds, or the one a place is (ADR-046), as a
 * message names it (#1498)
 */
interface ICPointerFact {
  /** The pointer as a message names it: "Dev handle", "parameter 1 of 'f'" */
  readonly text: string;
  /** Where C declares it: the handle's type, the header variable, the callee */
  readonly declared: string;
}

export default ICPointerFact;
