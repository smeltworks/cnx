import type IHeaderTypeReading from "../../../types/IHeaderTypeReading";
import type TType from "../../../types/TType";

/**
 * #2531: a settled type name as one file's own headers read it, for 1.4 to
 * record on the type; null for a cnx type, or a name no header declares
 */
type THeaderTypeReader = (
  type: Extract<TType, { kind: "struct" | "enum" | "external" }>,
) => IHeaderTypeReading | null;

export default THeaderTypeReader;
