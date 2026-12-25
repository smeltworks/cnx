/** What is wrong with one text, as `FidelityReport` prints it. */
interface IFidelityProblem {
  readonly message: string;
  /** Whether only its layout is wrong, which `prettier --write` changes. */
  readonly isLayoutOnly: boolean;
}

export default IFidelityProblem;
