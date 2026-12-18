import type ITypeAsRead from "./ITypeAsRead";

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
}

export default ISettledParameterFacts;
