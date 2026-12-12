import type IHeaderTypeReading from "./IHeaderTypeReading";

/**
 * #2531: a type's name as one file's own headers read it -- 1.4's reading,
 * recorded on a declaration there that names the type, and asked of a name
 * that carries no record. A name written in a cnx declaration is a header's
 * only where the file sees no cnx type of it and a header declares it, so it
 * reads as null otherwise. One `knownForeign` is a header's whatever cnx
 * declares: a C++ `external` type, or a name a header gave -- a typedef's
 * element, a field's type.
 */
type THeaderTypeReader = (
  name: string,
  knownForeign: boolean,
) => IHeaderTypeReading | null;

export default THeaderTypeReader;
