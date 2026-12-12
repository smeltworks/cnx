import type IHeaderTypeReading from "./IHeaderTypeReading";

/**
 * A type arm that can name a header's type: a struct, an enum or an external
 * type (#2531). Which arms these are is `THeaderNamedType`'s to say.
 */
interface IHeaderReadable {
  /**
   * #2531: a header's type named here, as the file that wrote it reads it.
   * 1.4 Resolve records it; absent for a cnx type, and for one written
   * after 1.4 in the file reading it, which reads its own headers.
   */
  readonly header?: IHeaderTypeReading;
}

export default IHeaderReadable;
