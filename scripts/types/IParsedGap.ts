/** A gap between two neighbors in the parse tree of a text. */
interface IParsedGap {
  /** Which gap of the grammar it is, as `GrammarPrograms.gapKind` names it. */
  readonly kind: string;
  /** The index, in `SourceTokens.read`, of the token it stands before. */
  readonly at: number;
}

export default IParsedGap;
