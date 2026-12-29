import type TSymbol from "../../../types/symbols/TSymbol";
import type ILexicalFrame from "../../../types/ILexicalFrame";
import type IDeclaredForeignValue from "./IDeclaredForeignValue";
import type IScopeParts from "../../../types/IScopeParts";

/**
 * What `Program.bindValue` reads to decide what a spelling means.
 *
 * Built twice, from the same declarations: once while 1.4 folds consts and
 * dimensions, over the frames and symbols as 1.3 declared them, and once for
 * the finished program, over the settled ones. A binding reads only names,
 * spans and scope paths, which settling does not change, so both give the
 * same answer -- and the fold binds a name exactly as every later pass does
 * (#1664 review).
 */
interface IBindingFacts {
  readonly framesByFile: ReadonlyMap<string, ILexicalFrame>;
  /** Every declaration of the run, by its C name */
  readonly symbolsByCName: ReadonlyMap<string, readonly TSymbol[]>;
  /** The same by scope path and name (`Program.identityKey`, #2116). */
  readonly symbolsByIdentity: ReadonlyMap<string, readonly TSymbol[]>;
  readonly foreignNames: ReadonlySet<string>;
  /**
   * #1881: each file's `foreignNames` -- those a header it includes itself
   * declares, the only ones a spelling there binds
   */
  readonly foreignNamesByFile: ReadonlyMap<string, ReadonlySet<string>>;
  /**
   * #1175: the variables and functions among `foreignNames` -- what a
   * constant expression naming one is worth
   */
  readonly foreignValues: ReadonlyMap<
    string,
    ReadonlyArray<IDeclaredForeignValue>
  >;
  /**
   * The files each file can see: itself and its include closure. A scope
   * member or global declared anywhere else binds nothing there (#1760
   * second review: the run-wide index let a sibling's scope member beat a
   * visible global).
   */
  readonly visibleFiles: ReadonlyMap<string, ReadonlySet<string>>;
  /**
   * ADR-016: each scope's parts, by the scope's path. A file that declares a
   * part sees every member of the scope, with no include between the parts.
   */
  readonly scopeParts: ReadonlyMap<string, IScopeParts>;
}

export default IBindingFacts;
