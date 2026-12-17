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
  /**
   * How C spells its type (`CPointerParameter.valueType`): what 2.1's E0895
   * and E0970 compare with the pointee, a header's `size_t` included. Null
   * when it has no one type.
   */
  readonly argCType: string | null;
  /** The declared type of the variable it names, when it names one */
  readonly declared: TTypeInfo | undefined;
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
