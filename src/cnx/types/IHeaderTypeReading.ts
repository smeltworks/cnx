import type IOperandType from "./IOperandType";

/**
 * A header's type named in a cnx declaration, as the file that wrote the
 * declaration reads it (#2531): the declaration that file's own headers make
 * of the name, its typedefs followed to the type they name in the same
 * headers. 1.4 Resolve records it on the settled type, once, and every file
 * that reads the declaration takes it. Looking the name up again in the
 * reading file's headers takes whichever declaration the build read first,
 * where two headers declare the name differently.
 */
interface IHeaderTypeReading {
  /**
   * The type the typedefs name: an integer, a float, an enum or a struct.
   * Null where the walk names none -- a pointer typedef (#2497), or a type
   * cnx does not read.
   */
  readonly element: Pick<
    IOperandType,
    "typeName" | "category" | "bitWidth"
  > | null;
  /** The dimensions the typedefs add: `typedef uint8_t buf_t[4]` adds 4 */
  readonly dimensions: ReadonlyArray<number | string>;
  /** Whether a typedef on the way is `volatile`, so each read has a side effect */
  readonly volatile: boolean;
  /** The spelling that named an integer or float whose width cnx does not fix */
  readonly spelling: string | null;
  /** The spelling the element was named by, typedefs followed to it */
  readonly named: string | null;
  /** ADR-058: the bits of one value of the type; null where cnx fixes none */
  readonly bits: number | null;
  /** ADR-058: a header struct's field count; null for any other type */
  readonly fieldCount: number | null;
}

export default IHeaderTypeReading;
