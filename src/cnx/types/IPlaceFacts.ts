import type TArrayPlace from "./TArrayPlace";
import type ICPointerPlace from "./ICPointerPlace";
import type IFunctionTypeFacts from "./IFunctionTypeFacts";

/**
 * What 2.1 knows of a place besides its type, which a type does not say
 * (#1498); `IValueFacts` is the value's side
 */
interface IPlaceFacts {
  /** The struct it is, by the name 2.1 settled; null for any other type */
  readonly struct: string | null;
  /** The C pointer it is (ADR-046); null for none */
  readonly pointer: ICPointerPlace | null;
  /**
   * The number type it holds, as a message names it ("u32"); null for a
   * place that holds no one number
   */
  readonly numberType: string | null;
  /**
   * Whether a whole `string<N>` is written there: not one element of a list
   * of them, and not a string's characters (`s[0, 2] <-`)
   */
  readonly takesWholeString: boolean;
  /** The enum it is, by the name 2.1 settled; null for any other type */
  readonly enumType: string | null;
  /**
   * The place a whole array lands in; null for a place of no array, and for
   * a window into one, a slice or a bit range written (ADR-007)
   */
  readonly wholeArray: TArrayPlace | null;
  /**
   * The function type it takes (ADR-029, ADR-040), which E0879 compares a
   * function with; null for a place of no function type
   */
  readonly function: IFunctionTypeFacts | null;
}

export default IPlaceFacts;
