/**
 * ADR-029: the typedef of one callback type as a C file writes it, with the
 * function it is the type of. A C file written from more than one cnx file
 * (ADR-016, #2275) holds each once, which is found by the function and not
 * by the text.
 */
interface ICallbackTypedef {
  /** The C name of the function the typedef is the type of */
  readonly name: string;
  /** The typedef, one line of C */
  readonly text: string;
}

export default ICallbackTypedef;
