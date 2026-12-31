import type IHeaderEmissionFacts from "../../headers/types/IHeaderEmissionFacts";
import type ISourceParts from "./ISourceParts";

/**
 * 2.3 Render's artifact for one file: its C in parts and its header's input
 * (#1991). `SourceRenderer` and `HeaderRenderer` write the run's text from
 * every file's, in one step each.
 */
interface IRenderedSource {
  readonly source: ISourceParts;
  readonly headerFacts: IHeaderEmissionFacts | null;
}

export default IRenderedSource;
