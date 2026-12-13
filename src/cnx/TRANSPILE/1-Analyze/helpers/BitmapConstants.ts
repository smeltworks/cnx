import type IProgramSyntax from "../../../types/syntax/IProgramSyntax";
import type TValueBinding from "../../../types/TValueBinding";
import ConstantFold from "../../../utils/ConstantFold";
import VariableDeclarations from "../../../utils/VariableDeclarations";
import type IAnalysisContext from "../types/IAnalysisContext";
import type IBitmapConstant from "../types/IBitmapConstant";
import ValuePositions from "./ValuePositions";
import type IValuePositions from "../../../types/IValuePositions";

/**
 * ADR-034: the initializer of each read-only bitmap the file declares, by the
 * declaration itself. It resolves no name: the fold binds a name by the walk
 * every constant fold reads (`constantTargetOf`), then folds the initializer
 * of the declaration that names, which a symbol keeps only lowered.
 */
class BitmapConstants {
  static of(
    program: IProgramSyntax,
    positions: IValuePositions,
    context: IAnalysisContext,
  ): ReadonlyMap<object, IBitmapConstant> {
    const constants = new Map<object, IBitmapConstant>();
    for (const { declaration } of VariableDeclarations.in(program)) {
      const initializer = declaration.initializer;
      if (initializer === null || declaration.dimensions.length > 0) continue;
      // The declared type as 2.1's walk settled it (#2722)
      const bitmap =
        ValuePositions.destinationOf(positions.sites, initializer)
          ?.bitmapTypeName ?? null;
      if (bitmap === null) continue;
      const identity = BitmapConstants.identityOf(
        context.program.declarationOf(
          context.sourceFile,
          declaration.name,
          declaration.nameSpan,
        ),
      );
      if (identity !== null) constants.set(identity, { bitmap, initializer });
    }
    return constants;
  }

  /**
   * The declaration a binding names when it has a compile-time value: a
   * read-only one that is not `volatile`; null otherwise
   */
  static identityOf(binding: TValueBinding | null): object | null {
    if (binding?.kind === "local") {
      return ConstantFold.hasCompileTimeValue(binding.declaration)
        ? binding.declaration
        : null;
    }
    if (binding?.kind === "variable") {
      return ConstantFold.hasCompileTimeValue(binding.symbol)
        ? binding.symbol
        : null;
    }
    return null;
  }
}

export default BitmapConstants;
