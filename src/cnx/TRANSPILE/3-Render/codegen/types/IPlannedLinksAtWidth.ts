/**
 * ADR-034: a binary level whose links are whole-bitmap operations, each
 * computed at its bitmap's width: `render` writes the
 * link at the width from its left operand's C, already written, its
 * operator and its right operand's C.
 */
interface IPlannedLinksAtWidth {
  readonly render: (left: string, operator: string, right: string) => string;
}

export default IPlannedLinksAtWidth;
