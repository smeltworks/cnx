import type ISourceSpan from "./ISourceSpan";
import type TOverflowBehavior from "./TOverflowBehavior";
import type TType from "./TType";
import type TConstExpr from "./TConstExpr";
import type TSettledConst from "./TSettledConst";
import type TNameMove from "./TNameMove";
import type IOverflowBounds from "./IOverflowBounds";
import type IWrittenField from "./IWrittenField";

/**
 * One declaration inside a function: a local, a parameter, a `for` variable
 * or a constructor declaration (#1668, #1664).
 *
 * File-scope globals and scope members are NOT here: they are the
 * `IVariableSymbol`s they already are, reached by C-name identity. A local is
 * never a symbol table entry -- two functions may each declare an `i`.
 *
 * Built by 1.3 Declare from the parse tree, and settled by 1.4 Resolve: its
 * type made concrete, a const's value and its array dimensions folded in the
 * lexical environment. Plain data; no parse node.
 */
interface ILocalDeclaration {
  readonly name: string;
  readonly kind: "local" | "parameter" | "for" | "constructor";
  /** The declarator IDENTIFIER's span */
  readonly span: ISourceSpan;
  /**
   * #1643: the whole declaration's span, initializer included. It is defined
   * where this closes (`DefinitionPoint`), so its own initializer names
   * something not yet defined (ADR-030).
   */
  readonly extent: ISourceSpan;
  readonly type: TType;
  /** Leading first; a const name 1.4 could not fold stays its text */
  readonly arrayDimensions: ReadonlyArray<number | string>;
  /** #1175: each dimension as written, index-aligned; null where 1.3 already knew the size */
  readonly arrayDimensionExprs: ReadonlyArray<TConstExpr | null>;
  /**
   * #2878: each dimension's source spelling (`TExpression.written`),
   * index-aligned with arrayDimensions; null where 1.3 already knew the size
   * or 1.4 settled it. 1.4 leaves text only beside an unresolved dimension,
   * so editor responses can report the bound without rebuilding its syntax.
   */
  readonly arrayDimensionTexts: ReadonlyArray<string | null>;
  readonly isConst: boolean;
  readonly isAtomic: boolean;
  /** `volatile`, written or implied by `atomic` (ADR-049), as 1.2 lowered it */
  readonly isVolatile: boolean;
  /** ADR-044; `clamp` when unspecified, and for a parameter */
  readonly overflowBehavior: TOverflowBehavior;
  /**
   * ADR-044: the bounds its `clamp(low, high)` or `wrap(low, high)` carries;
   * null for a bare modifier or none. Required, as the behavior beside it is,
   * so a site that builds one cannot lose them (#2602).
   */
  readonly overflowBounds: IOverflowBounds | null;
  /** The initializer's text, or null */
  readonly initialValue: string | null;
  /** #1175: a const's initializer as written, which `constValue` folds from */
  readonly initialValueExpr: TConstExpr | null;
  /**
   * #1643: whether the declaration spells its own name, bare, before it
   * closes -- a spelling that binds the declaration it shadows (ADR-057)
   */
  readonly spellsOwnName: boolean;
  /** #895: what the initializer calls (`VariableCollector.calleeOf`) */
  readonly initializerCallee: string | null;
  /**
   * ADR-044 (#2602): the fields a struct initializer lists, as a variable
   * symbol's `initializerFields`; null for any other initializer or none
   */
  readonly initializerFields: readonly IWrittenField[] | null;
  /**
   * A const local's value, settled by 1.4 in the lexical environment, or why
   * it has none; null for anything else
   */
  readonly constValue: TSettledConst | null;
  /**
   * #1934: the C identifier the declaration is emitted under, settled by 1.4.
   * ADR-057: a local that shadows a file-scope name is `<function>__<name>`,
   * so `global.name` still reaches past it; anything else keeps its name.
   * Null until 1.4 settles it. Every reference reads this, through the
   * binding at its own position, so a block's rename ends with the block.
   */
  readonly emittedName: string | null;
  /**
   * The local a parameter is given on entry, which the body uses instead of
   * it: its C name, settled by 1.4 with `emittedName`. A bounded parameter
   * passed by value is narrowed into a `const` one (ADR-044, #2602). A `mut`
   * C string, whose pointer is the value (ADR-046), is copied into one the
   * body may write, since a parameter should not be modified (MISRA C:2012
   * Rule 17.8, #2817). The signature and the header keep `emittedName`. Null
   * for anything else, and before 1.4 settles it.
   */
  readonly entryLocalName: string | null;
  /**
   * #1643 review: why `emittedName` is not `name`, settled with it -- empty
   * when it is, and before 1.4 settles it
   */
  readonly nameMoves: ReadonlyArray<TNameMove>;
}

export default ILocalDeclaration;
