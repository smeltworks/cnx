import type Preprocessor from "../../cnx/PARSE/2-Parse/preprocessor/Preprocessor";

/** A compiler's run, and everything found about the compiler it was built from */
interface IBuiltPreprocessor {
  readonly from: string;
  readonly preprocessor: Preprocessor;
}

export default IBuiltPreprocessor;
