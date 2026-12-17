import type ISourceSpan from "../../../types/ISourceSpan";

/** ADR-015: a read that needs a part defined, where the source writes it */
interface IDefinitionRead {
  /** The place as the read names it: `count`, `Lib.counter`, `cfg` */
  readonly text: string;
  /** The field the read names first (`rate` in `cfg.rate.max`), or null */
  readonly field: string | null;
  /** The read as cnx writes it: `cfg.rate`, `buf[i]` */
  readonly written: string;
  readonly span: ISourceSpan;
  readonly sourceFile: string;
  /** The function the read is in */
  readonly functionName: string;
}

export default IDefinitionRead;
