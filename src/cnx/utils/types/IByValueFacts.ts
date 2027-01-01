import type IProgram from "../../types/IProgram";

/** What the by-value decision reads; each pass hands over its own view */
interface IByValueFacts {
  readonly program: IProgram | null;
  /** Whether a type is a struct, which ADR-006 passes by reference */
  isKnownStruct(typeName: string): boolean;
  /**
   * The settled answers an owner pass already holds, so it can decide a
   * parameter's passing before `Program` exists (#2886). Absent, they are
   * read from `program`.
   */
  readonly passesByValueScalar?: (
    functionName: string,
    paramName: string,
  ) => boolean;
  readonly isCallbackCompatibleFunction?: (functionName: string) => boolean;
  readonly isKnownEnum?: (typeName: string) => boolean;
}

export default IByValueFacts;
