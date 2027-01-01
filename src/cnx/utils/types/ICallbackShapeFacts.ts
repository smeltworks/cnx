import type ICodeGenSymbols from "../../types/ICodeGenSymbols";
import type IProgram from "../../types/IProgram";
import type IResolvedSymbols from "../../types/IResolvedSymbols";
import type IByValueFacts from "./IByValueFacts";

/**
 * The data the `_fp` shape is decided from. Data only, no answers: 2.1 and
 * 2.2 hand over the same three things, and every rule that reads them lives
 * in `CallbackParameterShape`.
 */
interface ICallbackShapeFacts {
  readonly program: IProgram | null;
  /** The file's declared types; its `functionReturnTypes` are its function-as-types */
  readonly symbols: ICodeGenSymbols;
  readonly symbolTable: IResolvedSymbols;
  /**
   * #2886: the settled parameter-passing facts an owner pass already holds,
   * so 1.4 can shape a wired function's C signature before `Program` exists.
   * Absent, `CallbackParameterShape` reads them from `program`.
   */
  readonly byValue?: IByValueFacts;
}

export default ICallbackShapeFacts;
