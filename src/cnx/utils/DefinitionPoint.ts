import type ISourceSpan from "../types/ISourceSpan";
import type ISourcePosition from "./types/ISourcePosition";
import type TDefinedAt from "./types/TDefinedAt";

/**
 * #1643 (ADR-030): a declaration is defined once it closes -- after its
 * initializer, or after its last member -- whatever declares it: a local, a
 * `for` variable, a parameter, a global, a scope member, or a struct, an enum
 * or a bitmap. The one place that point is decided, and the one place each
 * kind's extent is chosen.
 */
class DefinitionPoint {
  /** Whether `declaration` is defined at `at` */
  static isDefinedAt(
    declaration: Parameters<TDefinedAt>[0],
    at: Pick<ISourcePosition, "line" | "column">,
  ): boolean {
    const extent = DefinitionPoint.extentOf(declaration);
    return (
      extent.endLine < at.line ||
      (extent.endLine === at.line && extent.endColumn <= at.column)
    );
  }

  /**
   * The whole declaration, initializer included: a local records it as its
   * `extent`; a global's or member's `span` is the whole declaration
   * (VariableCollector), the one span it has, as a type's is its definition
   */
  private static extentOf(
    declaration: Parameters<TDefinedAt>[0],
  ): Pick<ISourceSpan, "endLine" | "endColumn"> {
    return "extent" in declaration ? declaration.extent : declaration.span;
  }
}

export default DefinitionPoint;
