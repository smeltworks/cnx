/**
 * VariableModifierBuilder - Renders a declaration's modifiers as C qualifiers
 *
 * Issue #696: Extracted from CodeGenerator to reduce cognitive complexity
 * and eliminate duplication across generateVariableDecl, generateParameter,
 * and ControlFlowGenerator.generateForVarDecl.
 *
 * Handles:
 * - const, volatile and extern, each rendered once, from the modifiers 1.2
 *   lowered: an `atomic` binding arrives `volatile` (ADR-049)
 */

import type TranspileState from "../../../TranspileState";
import IRenderedModifiers from "../types/IRenderedModifiers";
import type IVariableDeclarationSyntax from "../../../../types/syntax/IVariableDeclarationSyntax";

/** The written modifiers, as 1.2 lowered them (#1932) */
type TModifierFlags = Pick<
  IVariableDeclarationSyntax["modifiers"],
  "volatile" | "mut"
>;

/**
 * Renders the modifiers 1.2 lowered as the C qualifiers they declare.
 */
class VariableModifierBuilder {
  /**
   * Build modifiers for a variable declaration.
   *
   * @param modifiers - The written modifiers
   * @param inFunctionBody - Whether we're inside a function body (affects extern)
   * @param mode - The run's mode, as `TranspileState` holds it from `Program` (#1428)
   * @param isPointer - Whether the object is declared as a pointer (`DeclaredPointer`),
   *   whose `const` qualifies what it points to, not the object
   * @returns Modifier strings ready for use in generated code
   */
  static build(
    modifiers: TModifierFlags,
    inFunctionBody: boolean,
    mode: Pick<TranspileState, "cppMode">,
    isPointer = false,
  ): IRenderedModifiers {
    const qualifiers = VariableModifierBuilder.buildSimple(modifiers);

    // Issue #525: Add extern for top-level const in C++ for external linkage
    // In C++, const at file scope has internal linkage by default, so extern is needed.
    //
    // Issue #852 (MISRA Rule 8.5): In C mode, do NOT add extern to definitions.
    // A file-scope declaration is always a definition -- one with no
    // initializer is zero-initialized -- and the extern declaration comes from
    // the header. In C++, extern gives the definition external linkage.
    //
    // ADR-071: only a `const` object has internal linkage. A read-only pointer
    // (`const Dev* G`, an opaque handle) is not one -- its `const` is the
    // pointee's -- so it is external already, and `extern` with an
    // initializer is g++'s "initialized and declared 'extern'".
    const needsExtern =
      qualifiers.const !== "" && !isPointer && !inFunctionBody && mode.cppMode;

    return {
      const: qualifiers.const,
      volatile: qualifiers.volatile,
      extern: needsExtern ? "extern " : "",
    };
  }

  /**
   * The qualifiers alone, for a declaration that is never `extern`, such as a
   * `for` header's variable.
   *
   * @param modifiers - The written modifiers
   * @returns `const` and `volatile`, each rendered once
   */
  static buildSimple(
    modifiers: TModifierFlags,
  ): Pick<IRenderedModifiers, "const" | "volatile"> {
    return {
      const: VariableModifierBuilder.constOf(modifiers),
      volatile: modifiers.volatile ? "volatile " : "",
    };
  }

  /** ADR-071: a read-only binding is C's `const` */
  private static constOf(modifiers: Pick<TModifierFlags, "mut">): string {
    return modifiers.mut ? "" : "const ";
  }

  /**
   * The qualifiers a declaration is written with, in the one order every
   * declaration is: `extern`, then `volatile`, then `const`. A statement, a
   * scope member, a `for` header's variable, a string, a register member and
   * the header's `extern` all ask this, so a `.c` and its `.h` cannot spell
   * one variable two ways (they did: `const volatile` against
   * `extern volatile const`).
   *
   * @param modifiers - The rendered modifiers
   * @returns Combined string like "extern volatile const "
   */
  static toPrefix(modifiers: IRenderedModifiers): string {
    return `${modifiers.extern}${modifiers.volatile}${modifiers.const}`;
  }
}

export default VariableModifierBuilder;
