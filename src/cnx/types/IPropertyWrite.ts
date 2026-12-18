import type IChainStep from "./IChainStep";
import type TPostfixOpSyntax from "./syntax/TPostfixOpSyntax";

/**
 * #2079: where a chain passes through a property -- the op it happens at
 * (whose span and name a diagnostic reports) and the typer's step that
 * resolved it. The typer decides which step it is (#1760), once.
 */
interface IPropertyWrite {
  readonly op: TPostfixOpSyntax;
  readonly step: IChainStep;
  /** The step's `property`, narrowed: an entry only exists when one is set */
  readonly property: string;
}

export default IPropertyWrite;
