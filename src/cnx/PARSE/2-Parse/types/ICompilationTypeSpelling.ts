/** ADR-015: where a C++ declaration spells the type it gives a name, by the places of its tokens */
interface ICompilationTypeSpelling {
  /** Where its first token is */
  readonly from: number;
  /** Where the token after its last is */
  readonly to: number;
}

export default ICompilationTypeSpelling;
