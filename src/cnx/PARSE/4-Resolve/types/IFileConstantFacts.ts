import type IForeignOrigin from "../../../types/IForeignOrigin";
import type TType from "../../../types/TType";
import type IHeaderTypeReading from "../../../types/IHeaderTypeReading";

/**
 * What a constant name's facts read of the program's files, beside the binder
 * (#1175): the same answers for 1.4's settling and every later pass.
 */
interface IFileConstantFacts {
  /** ADR-057: whether a qualified type name is a scope type `sourceFile` sees */
  isScopeTypeVisibleFrom(sourceFile: string, qualifiedName: string): boolean;
  /** `IProgram.qualifiedTypeName`: the spelling 1.3 gave a written `Scope.T` */
  qualifiedTypeName(sourceFile: string, written: string): string;
  /** Whether `sourceFile` includes a C or C++ header, so a name may be a macro */
  includesForeignHeader(sourceFile: string): boolean;
  /** `IProgram.seesHeaderMacro` */
  seesHeaderMacro(sourceFile: string, name: string): boolean;
  /** #1881: whether a header `sourceFile` includes itself declares it */
  seesForeignSymbol(sourceFile: string, symbol: IForeignOrigin): boolean;
  /** `IProgram.hidesHeaderName` */
  hidesHeaderName(sourceFile: string, name: string): boolean;
  /**
   * #2531: a type's name as `sourceFile` reads the headers (#2474), through
   * 1.4's reader for that file: a header struct's fields, its bits, its
   * field count and its typedef's dimensions are all read from it
   */
  headerReading(
    sourceFile: string,
    name: string,
    knownForeign: boolean,
  ): IHeaderTypeReading | null;
  /** #1975 review: `TypeHead.header` over the run's headers */
  headerTypeHead(name: string): TType | null;
  /**
   * A header struct declared without a typedef, which C names `struct X`, in
   * the headers `sourceFile` reads (#2745)
   */
  headerNeedsStructKeyword(sourceFile: string, structName: string): boolean;
}

export default IFileConstantFacts;
