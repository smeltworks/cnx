/** ADR-015: a jump to a label (`goto`), or the label a jump goes to */
interface IFrameworkLabel {
  readonly kind: "goto" | "label";
  readonly label: string;
}

export default IFrameworkLabel;
