import EnumTypeSafetyAnalyzer from "../../../../../cnx/TRANSPILE/1-Analyze/EnumTypeSafetyAnalyzer";
import WholeBitmapOperations from "../../../../../cnx/TRANSPILE/1-Analyze/helpers/WholeBitmapOperations";
import type IAnalysisContext from "../../../../../cnx/TRANSPILE/1-Analyze/types/IAnalysisContext";
import type IValuePositions from "../../../../../cnx/types/IValuePositions";
import type TZeroConstant from "../../../../../cnx/TRANSPILE/1-Analyze/types/TZeroConstant";
import type IProgramSyntax from "../../../../../cnx/types/syntax/IProgramSyntax";

/**
 * The known-bits fold's answer to ADR-035's zero fill, run as 2.1 runs it
 * before the fill checks, so a test of either reads the real fold
 */
class BitmapZeroFold {
  static of(
    program: IProgramSyntax,
    positions: IValuePositions,
    context: IAnalysisContext,
  ): TZeroConstant {
    const fold = new EnumTypeSafetyAnalyzer(context);
    fold.analyze(
      program,
      positions,
      WholeBitmapOperations.of(program, positions, context),
    );
    return (value) => fold.isZeroConstant(value);
  }
}

export default BitmapZeroFold;
