import type IRecordedRequirement from "../../../../types/IRecordedRequirement";

/** One file's finished C, and what its head costs (#1143) */
interface IRenderedFileSource {
  readonly code: string;
  readonly requirements: readonly IRecordedRequirement[];
}

export default IRenderedFileSource;
