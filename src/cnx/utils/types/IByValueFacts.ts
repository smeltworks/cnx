import type IProgram from "../../types/IProgram";

/** What the by-value decision reads; each pass hands over its own view */
interface IByValueFacts {
  readonly program: IProgram | null;
  /** Whether a type is a struct, which ADR-006 passes by reference */
  isKnownStruct(typeName: string): boolean;
}

export default IByValueFacts;
