import type IRecordedRequirement from "../../../../types/IRecordedRequirement";
import type IHeaderEmissionFacts from "../../headers/types/IHeaderEmissionFacts";
import type IMovedScopePart from "../../../../types/IMovedScopePart";

/** 2.3 Render's artifact for one file: its C, its header's input and its requirements (#1991) */
interface IRenderedSource {
  readonly code: string;
  readonly headerFacts: IHeaderEmissionFacts | null;
  readonly requirements: readonly IRecordedRequirement[];
  /** The blocks of scopes whose home is another file, by that home (#2275) */
  readonly movedParts: readonly IMovedScopePart[];
}

export default IRenderedSource;
