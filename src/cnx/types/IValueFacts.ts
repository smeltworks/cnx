import type ICPointerFact from "./ICPointerFact";
import type IFunctionTypeFacts from "./IFunctionTypeFacts";
import type TEnumValueKind from "./TEnumValueKind";

/**
 * What 2.1 knows of a value besides its type, which a type does not say
 * (#1498). `ValidTypeAssignment` and `ValidTypeCast` decide each pair from
 * these and `IPlaceFacts`; each fact is answered once, by the rule that owns
 * it.
 */
interface IValueFacts {
  /** The struct it is, by the name 2.1 settled; null for any other type */
  readonly struct: string | null;
  /**
   * The C pointer it is or holds: a variable C holds through a pointer is
   * spelled as the type it points to (ADR-046). Null for none
   */
  readonly pointer: ICPointerFact | null;
  /** The number it is, as a message names it ("an integer"); null for none */
  readonly numberName: string | null;
  /**
   * True for a string, false for a value cnx knows is none, null where cnx
   * cannot tell (`OperandTyper.isStringValue`)
   */
  readonly isString: boolean | null;
  /**
   * Its kind as ADR-017 reads it. A member path that names nothing is a
   * value of no enum (`other`)
   */
  readonly enumValue: TEnumValueKind;
  /**
   * ADR-029 §2: it is a value of a callback type a struct's field has, so it
   * stands in for no other callback type (E0880). False for any other value
   */
  readonly nominalCallback: boolean;
  /**
   * The function types it can be, as `place.function` is the one the place
   * takes: one for a cnx function or a value of a function type, one per
   * overload for a C function a C++ run shares a name across (#2776), and
   * empty for a value that is no function (#1498). `FunctionTypeFacts`
   * compares these with the place's rather than deriving them again at the
   * error, which is where E0879 names a parameter (#1609)
   */
  readonly function: ReadonlyArray<IFunctionTypeFacts>;
}

export default IValueFacts;
