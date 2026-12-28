import TSymbolKind from "./TSymbolKind";
import TLanguage from "./TLanguage";
import type ISourceSpan from "../../cnx/types/ISourceSpan";

/**
 * Symbol information for IDE features (autocomplete, hover)
 * Simplified version of ISymbol for extension use
 */
interface ISymbolInfo {
  /** Symbol name (e.g., "toggle", "DR_SET") - local name without parent prefix */
  name: string;
  /** Full qualified name (e.g., "LED_toggle", "GPIO7_DR_SET") */
  fullName: string;
  /** Kind of symbol */
  kind: TSymbolKind;
  /**
   * Dot-path identifier matching cnx syntax (e.g., "LED.toggle", "Color.Red").
   * A parameter or local appends its declaration position as `@line:column`
   * (e.g., "doubled.level@6:16"), so sibling blocks may declare the same name.
   */
  id: string;
  /**
   * Parent's dot-path identifier (e.g., "LED" for "LED.toggle"), absent for
   * top-level. A parameter or local's parent is the function that declares it.
   */
  parentId?: string;
  /** Type of the symbol (e.g., "void", "u32") */
  type?: string;
  /**
   * Settled array dimensions of an array parameter or local, leading first;
   * absent for a scalar. A dimension is a number once folded, or its text.
   */
  arrayDimensions?: ReadonlyArray<number | string>;
  /** Parent namespace/class/register name */
  parent?: string;
  /** Function signature (e.g., "void toggle()") */
  signature?: string;
  /** Access modifier for register members (rw, ro, wo, w1c, w0c, w1s) */
  accessModifier?: string;
  /** Line number in source (1-based) */
  line: number;
  /** Column of the symbol's name in source (0-based), when reported */
  column?: number;
  /**
   * A parameter or local's lexical frame: the source span in which it is
   * visible. Sibling frames do not overlap and nested frames are contained.
   */
  visibleIn?: ISourceSpan;
  /**
   * A parameter or local's whole declaration, initializer included. It binds
   * only after this span closes, so its own initializer does not see it.
   */
  declarationExtent?: ISourceSpan;
  /** Array size or bit width */
  size?: number;
  /** Source file path where this symbol is defined */
  sourceFile?: string;
  /** Language of the source file */
  language?: TLanguage;
}

export default ISymbolInfo;
