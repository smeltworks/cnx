import type IArgumentPassing from "./IArgumentPassing";
import type TTypeInfo from "../../../types/TTypeInfo";

/** What 2.2 knows of one argument to a C or C++ function (#1991) */
interface ICArgumentFacts {
  /** The parameter it binds to, when the callee declares one */
  readonly param: IArgumentPassing["param"];
  /** #2117: an argument a scanf-family call's literal format fills (`ScanfFormat`) */
  readonly filledByFormat: boolean;
  /** #937: a callback-promoted parameter of the function it is written in */
  readonly promotedHandle: boolean;
  /** Its type, or null when nothing names one */
  readonly argType: string | null;
  /** The declared type of the variable it names, when it names one */
  readonly declared: TTypeInfo | undefined;
  /**
   * #1978: an object C can take the address of -- a variable, a field, an
   * element or a header's variable (`MutArgument.isWritable`), the one answer
   * 2.1's E0969 and E0895 read. A call's or an operator's result, a bit or a
   * bitmap's field has none.
   */
  readonly isObject: boolean;
  /** A whole array, which C decays to a pointer to its first element */
  readonly isArray: boolean;
  /** ADR-030: one element of an array of handles, already a pointer */
  readonly isHandleArrayElement: boolean;
  /** ADR-030 / #1744: a struct field holding a handle, or one element of an array of them */
  readonly isHandleField: boolean;
  /** A parameter of a C function type, which C holds as a pointer to the function (1.4's stamp) */
  readonly isFunctionTypeParameter: boolean;
}

export default ICArgumentFacts;
