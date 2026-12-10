/**
 * ADR-034: a binary level whose links are whole-bitmap operations, each
 * computed at its bitmap's width: `render` writes the
 * link at the width from its left operand's C, already written, its
 * operator, its right operand's C, and the link's index in the level.
 */
interface IPlannedLinksAtWidth {
  readonly render: (
    left: string,
    operator: string,
    right: string,
    link: number,
  ) => string;
}

export default IPlannedLinksAtWidth;
