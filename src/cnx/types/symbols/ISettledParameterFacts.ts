import type IArrayTypedef from "../IArrayTypedef";
import type ITypeAsRead from "./ITypeAsRead";
import type IFunctionPointerReading from "../../utils/types/IFunctionPointerReading";

/**
 * What 1.4 Resolve settles about a header parameter once every header is
 * declared, for a C header's parameter and a C++ one's alike (#2541).
 */
interface ISettledParameterFacts {
  /**
   * The pointer the parameter's type names through a typedef (`bytes_t`,
   * `const PointRef`), which `type` spells only by the typedef's name. Absent
   * where `type` spells its own pointers or names none.
   */
  readonly spelledPointer?: ITypeAsRead;
  /**
   * The typedef the parameter's type names an array of a struct with no name
   * by, whose element `type` spells only by its text (#1609)
   */
  readonly arrayTypedef?: IArrayTypedef;
  /**
   * #2886: the one reading of a parameter whose C type takes a function,
   * settled here from the typedefs its own header sees (#2474). Present on
   * every settled header parameter, null where it takes no function; later
   * passes read this answer instead of walking the type again.
   */
  readonly functionPointer?: IFunctionPointerReading | null;
}

export default ISettledParameterFacts;
