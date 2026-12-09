/**
 * ADR-034: the links of one binary level that are whole-bitmap operations,
 * from `from` on, each computed at its bitmap's width: `render` takes the
 * link's C, its left operand already written, and writes it at the width.
 */
interface IPlannedLinksAtWidth {
  readonly from: number;
  readonly render: (operation: string) => string;
}

export default IPlannedLinksAtWidth;
