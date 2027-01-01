/**
 * ADR-029: the single formatter for a callback typedef's parameter list.
 *
 * The `.c` and the `.h` each used to build this string themselves, and they
 * disagreed: the header dropped `const` and array dimensions, so
 * `void (*onReceive_fp)(const Message*)` in the implementation met
 * `void (*onReceive_fp)(Message*)` in the header. Nothing caught it while the
 * `.c` did not include its own header; once it does (#1164), the two meet in
 * one translation unit and the compiler rejects the redeclaration.
 *
 * Both paths now format from here, so there is one answer to "what does this
 * typedef look like?" rather than two that happened to agree for simple cases.
 */

import type ICallbackTypedefParameter from "../types/ICallbackTypedefParameter";
import FunctionTypeParameter from "./FunctionTypeParameter";
import ReturnBuffer from "./ReturnBuffer";
import ConstQualifier from "./ConstQualifier";
import type IFunctionPointerSpelling from "./types/IFunctionPointerSpelling";

class CallbackTypedefFormatter {
  /**
   * Format the parameter list between the parentheses of a callback typedef.
   */
  static formatParameterList(
    parameters: readonly ICallbackTypedefParameter[],
    isCppMode: boolean,
  ): string {
    if (parameters.length === 0) {
      return "void";
    }

    return parameters
      .map((parameter) =>
        CallbackTypedefFormatter.formatParameter(parameter, isCppMode),
      )
      .join(", ");
  }

  /**
   * Format a complete callback typedef declaration.
   */
  static format(
    returnType: string,
    typedefName: string,
    parameters: readonly ICallbackTypedefParameter[],
    isCppMode: boolean,
    returnBuffer: string | null,
  ): string {
    const spelled = CallbackTypedefFormatter.spelling(
      returnType,
      parameters,
      isCppMode,
      returnBuffer,
    );
    return `typedef ${spelled.result} (*${typedefName})${spelled.parameters};`;
  }

  /**
   * The function type a callback typedef points to, `R (P)`, as `format`
   * writes it: what 2.1 compares another function's type with (#2786)
   */
  static spelling(
    returnType: string,
    parameters: readonly ICallbackTypedefParameter[],
    isCppMode: boolean,
    returnBuffer: string | null,
  ): IFunctionPointerSpelling {
    // #1209: shaped as the function's own prototype, which fills a buffer
    const signature = ReturnBuffer.signature(
      returnType,
      CallbackTypedefFormatter.formatParameterList(parameters, isCppMode),
      returnBuffer,
    );
    return {
      result: signature.returnType,
      parameters: `(${signature.params})`,
    };
  }

  private static formatParameter(
    parameter: ICallbackTypedefParameter,
    isCppMode: boolean,
  ): string {
    // #1609: as the prototype writes it -- a `cstring` is `const char*`
    // already, and a second `const` is a type C++ rejects
    const constModifier = ConstQualifier.prefix(
      parameter.type,
      parameter.isConst === true,
    );

    // ADR-030: an opaque handle is a pointer in every mode, exactly as
    // `ParameterSignatureBuilder` spells the prototype -- and for an array,
    // each element is (#996).
    const handleSuffix = parameter.isOpaqueHandle ? "*" : "";

    if (parameter.isArray) {
      // #2205: a read-only array's element is written as its prototype writes
      // it, by `ConstQualifier.readOnlyElement`: a pointer element (a
      // `cstring`, a handle) is const after its `*`. Prefixing `const` here
      // made the typedef `const const char*` and `const Dev*`, another type
      // than its own function's.
      const element = `${parameter.type}${handleSuffix}`;
      const written = parameter.isConst
        ? ConstQualifier.readOnlyElement(element)
        : element;
      return `${written} ${parameter.name ?? ""}${parameter.arrayDims ?? ""}`;
    }

    if (parameter.isOpaqueHandle) {
      return `${constModifier}${parameter.type}${handleSuffix}`;
    }

    // ADR-045: `string<N>` is `const char*` at a parameter position -- the same
    // shape `ParameterSignatureBuilder._buildStringParam` gives the prototype.
    // Checked BEFORE the plain branch below, which returns the type alone and
    // would drop the `const`, leaving the typedef incompatible with the very
    // function it was derived from.
    if (parameter.isString) {
      return `${constModifier}${parameter.type}`;
    }

    if (parameter.isStruct && parameter.isPointer !== false) {
      // ADR-006: struct parameters become pointers in C, references in C++;
      // a C typedef's pointer is `*` in both (#895, #2886)
      const pointerOrReference =
        parameter.isTypedefPointer === true ? "*" : isCppMode ? "&" : "*";
      return `${constModifier}${parameter.type}${pointerOrReference}`;
    }

    if (parameter.isFunctionType) {
      return FunctionTypeParameter.spell(
        parameter.type,
        parameter.isConst === true,
        "",
      );
    }

    if (parameter.isPointer) {
      // ...a reference in C++, as the prototype spells `mut u32 v` `uint32_t& v`;
      // a C typedef's pointer is `*` in both (#895, #2886)
      const pointerOrReference =
        parameter.isTypedefPointer === true ? "*" : isCppMode ? "&" : "*";
      return `${constModifier}${parameter.type}${pointerOrReference}`;
    }

    // ADR-071: a read-only by-value parameter is `const`, as in its prototype;
    // a callback parameter, already a function pointer, never is.
    return `${constModifier}${parameter.type}`;
  }
}

export default CallbackTypedefFormatter;
