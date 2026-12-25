/**
 * VariableModifierBuilder - Renders a declaration's modifiers as C qualifiers
 *
 * Issue #696: Extracted from CodeGenerator to reduce cognitive complexity
 * and eliminate duplication across generateVariableDecl, generateParameter,
 * and ControlFlowGenerator.generateForVarDecl.
 *
 * Handles:
 * - const, volatile and extern, each rendered once
 * - ADR-049: which bindings are C's `volatile` (`isCVolatile`), the one
 *   answer the `.c` declaration and the header's `extern` both read
 */

import type TranspileState from "../../../TranspileState";
import IRenderedModifiers from "../types/IRenderedModifiers";
import type IVariableDeclarationSyntax from "../../../../types/syntax/IVariableDeclarationSyntax";

/** The written modifiers, as 1.2 lowered them (#1932) */
type TModifierFlags = Pick<
  IVariableDeclarationSyntax["modifiers"],
  "atomic" | "volatile" | "mut"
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
      volatile: VariableModifierBuilder.isCVolatile(modifiers)
        ? "volatile "
        : "",
    };
  }

  /**
   * ADR-049: `atomic` is `volatile` plus a read or write that cannot be torn,
   * and C can say only the first half, so an `atomic` binding is C's
   * `volatile` exactly as a `volatile` one is: one qualifier, never two.
   */
  static isCVolatile(
    modifiers: Pick<TModifierFlags, "atomic" | "volatile">,
  ): boolean {
    return modifiers.atomic || modifiers.volatile;
  }

  /** ADR-071: a read-only binding is C's `const` */
  private static constOf(modifiers: Pick<TModifierFlags, "mut">): string {
    return modifiers.mut ? "" : "const ";
  }

  /**
   * Build the combined modifier prefix string.
   *
   * @param modifiers - The modifier object
   * @returns Combined string like "extern const volatile "
   */
  static toPrefix(modifiers: IRenderedModifiers): string {
    return `${modifiers.extern}${modifiers.const}${modifiers.volatile}`;
  }
}

export default VariableModifierBuilder;
