import type IFunctionSymbol from "../../../types/symbols/IFunctionSymbol";
import type IFunctionDefinitions from "./IFunctionDefinitions";
import type IFrameworkBody from "./IFrameworkBody";
import type TEntryReason from "./TEntryReason";
import type IFrameworkDefinition from "../../../PARSE/2-Parse/types/IFrameworkDefinition";
import type ISyntaxNode from "../../../types/syntax/ISyntaxNode";
import type IProgramMember from "../../../types/syntax/IProgramMember";

/**
 * ADR-015: each cnx function's definition facts, over every file in the run,
 * and which functions are entry points: those nothing in the run starts, by
 * a call, a handover or a framework's call. A function handed over -- named
 * as a value, or held by a variable from its creation -- starts with what is
 * defined there.
 */
interface IDefinitionFacts {
  /** `callee`'s facts; null for a function whose body the run does not have */
  of(callee: IFunctionSymbol): IFunctionDefinitions | null;
  /**
   * The facts of a call through a value of callback type `type`, which may
   * hold any function the run uses as a value with its signature: what any
   * of them needs, what each defines, what any leaves undefined. Null where
   * the run uses no such function as a value.
   */
  ofCallback(type: IFunctionSymbol): IFunctionDefinitions | null;
  /**
   * ADR-010: the compile database what the build's own files call was read
   * from; null when the run found none, and so read no such call
   */
  compileDatabase(): string | null;
  /**
   * ADR-010: the first file the build compiles that defines a function by
   * `cName` itself, where the framework's calls of it are its own; null
   * where none does
   */
  definedElsewhere(cName: string): IFrameworkDefinition | null;
  /** Why `callee` is an entry point, or null where something in the run starts it */
  entryPointReason(callee: IFunctionSymbol): TEntryReason | null;
  /**
   * ADR-015: the first file, as the build names it, whose use of `callee`'s
   * name a framework's reading does not follow; null where none does
   */
  unfollowedIn(callee: IFunctionSymbol): string | null;
  /**
   * The functions `node` hands over: the one an expression names as a value,
   * or each a variable declaration with no initializer creates its variable
   * holding (ADR-029); empty for any other node. Asking checks the handover.
   */
  handedOverAt(node: ISyntaxNode): readonly IFunctionSymbol[];
  /** Each expression or declaration in `declaration` that hands functions over and that no walk has checked */
  uncheckedHandoversIn(
    declaration: IProgramMember["declaration"],
  ): readonly ISyntaxNode[];
  /**
   * Each function of a framework the build compiles that calls the
   * program's functions, as the ways through it and the calls on them
   */
  frameworkCallers(): readonly IFrameworkBody[];
}

export default IDefinitionFacts;
