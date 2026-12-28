import type ISourceSpan from "./ISourceSpan";
import type TChainRoot from "./TChainRoot";
import type TPostfixOpSyntax from "./syntax/TPostfixOpSyntax";

/**
 * A name as a file writes it where a value goes: `onUp`, `this.handler`,
 * `global.onUp`, `S.handler`. It says nothing of what the name is. A local, a
 * scope member or a global may declare it (ADR-057), which the binder decides
 * from where it is written. `ExpressionShape.writtenName` is the one producer.
 */
interface IWrittenName {
  readonly root: TChainRoot;
  readonly name: string;
  /** What is written after the name: `.handler` in `S.handler` */
  readonly ops: readonly TPostfixOpSyntax[];
  /** Where the name is written, which decides the locals in view */
  readonly at: Pick<ISourceSpan, "line" | "column">;
}

export default IWrittenName;
