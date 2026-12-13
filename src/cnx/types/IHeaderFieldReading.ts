import type IHeaderTypeReading from "./IHeaderTypeReading";
import type IStructFieldInfo from "./symbols/IStructFieldInfo";

/**
 * One field of a header struct named in a cnx declaration, as the file that
 * wrote the declaration reads it (#2531): the field as that file's headers
 * declare it, and its type as they read it. A file that reads the declaration
 * takes the field from here, never from its own headers, which may declare
 * the struct differently.
 */
interface IHeaderFieldReading {
  readonly name: string;
  /** The field as its struct declares it: its C type, dimensions and bit-field width */
  readonly info: IStructFieldInfo;
  /** Its type, read in the same headers: its own fields too, for a struct */
  readonly type: IHeaderTypeReading;
  /**
   * What calling it gives, the pointed-to function's result through any
   * typedefs to the pointer; null for a field that is no function pointer
   */
  readonly call: IHeaderTypeReading | null;
}

export default IHeaderFieldReading;
