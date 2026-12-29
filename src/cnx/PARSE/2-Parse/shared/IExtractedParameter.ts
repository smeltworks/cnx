import type IParameterDeclaratorFacts from "../../../types/symbols/IParameterDeclaratorFacts";

/**
 * Information extracted from a C/C++ parameter declaration.
 */
interface IExtractedParameter extends IParameterDeclaratorFacts {
  /** Parameter name (may be empty for abstract declarators) */
  readonly name: string;

  /** Parameter type as string */
  readonly type: string;

  /** Whether the parameter is const-qualified */
  readonly isConst: boolean;

  /** Whether the parameter is an array */
  readonly isArray: boolean;

  /** #2062: a C++ `T&`, which the callee may write through unless const */
  readonly isReference?: boolean;

  /**
   * #2768 review: the reference is a C++ `T&&`, which binds a temporary. It
   * declares another function than `T&` does
   */
  readonly isRvalueReference?: true;

  /**
   * A C++ reference whose object is const, so the callee cannot write it:
   * `const Sensor&`, and `Handler *const &`, whose pointer is (Devin, #2746)
   */
  readonly referencesConst?: true;

  /** #2473 review: a C++ default argument, `int n = 0`, which a call may leave out */
  readonly hasDefault?: boolean;
}

export default IExtractedParameter;
