/**
 * ADR-015: each cnx function's definition facts, over every file in the run
 * -- what it needs defined when it is called, and what it defines -- and which
 * functions are entry points.
 *
 * An entry point is a function nothing in the run starts: no other function
 * calls it or hands it over, no declaration hands it over, and no framework
 * calls it -- an ISR, `main`, a library's uncalled function -- and every
 * function only such functions start, as functions that hand each other
 * over and nothing else does. No function is one by its name. A function
 * handed over -- named as a value, as a callback to C, or held by a variable
 * from its creation, which ADR-029 gives a callback type's function --
 * starts with what is defined there: each handover checks its needs, as a
 * call does. A global variable is created before `main` runs.
 *
 * A function a framework the build compiles calls is no entry point either,
 * when every use the build's files make of its name is such a call: the
 * framework starts it from what each call before it defines. A use that
 * was not read keeps it one.
 *
 * A call through a callback value is a call of each function the value may
 * hold: each the run uses as a value with the callback type's signature
 * (ADR-029). It needs what any of them needs, and defines what every one of
 * them defines, as one function needs and defines along each way out. Each function's facts come from one walk of
 * its body, in its own file, the first time a caller or its own file asks.
 *
 * A call that reaches a function whose walk is under way -- recursion, which
 * MISRA C:2012 Rule 17.2 forbids but cnx does not yet reject when it is
 * indirect -- reads that function's facts so far: its needs, and what it
 * leaves undefined, never what it defines. The walk under way is repeated
 * until its facts stop changing, and a walk that read facts still being
 * decided is not kept.
 */
import type IFrameworkDefinition from "../../PARSE/2-Parse/types/IFrameworkDefinition";
import invariant from "../../utils/invariant";
import ExpressionNodes from "../../utils/ExpressionNodes";
import DeclarationParts from "../../utils/DeclarationParts";
import OperandTyper from "../../utils/OperandTyper";
import FunctionReference from "./helpers/FunctionReference";
import DefinedFunction from "./helpers/DefinedFunction";
import CallbackSignature from "./helpers/CallbackSignature";
import type IDefinitionExit from "./types/IDefinitionExit";
import InitializationAnalyzer from "./InitializationAnalyzer";
import type IFunctionSymbol from "../../types/symbols/IFunctionSymbol";
import type IFunctionDeclarationSyntax from "../../types/syntax/IFunctionDeclarationSyntax";
import type IProgramMember from "../../types/syntax/IProgramMember";
import type IProgramSyntax from "../../types/syntax/IProgramSyntax";
import type TExpressionOf from "../../types/syntax/TExpressionOf";
import type TExpression from "../../types/syntax/TExpression";
import type IAnalysisContext from "./types/IAnalysisContext";
import type IDefinitionFacts from "./types/IDefinitionFacts";
import type IFunctionDefinitions from "./types/IFunctionDefinitions";
import type IFrameworkBody from "./types/IFrameworkBody";
import type IUncreditedCall from "./types/IUncreditedCall";
import type TEntryReason from "./types/TEntryReason";
import FrameworkFlows from "../../PARSE/2-Parse/FrameworkFlows";
import type IFrameworkCall from "../../PARSE/2-Parse/types/IFrameworkCall";
import type IFrameworkCaller from "../../PARSE/2-Parse/types/IFrameworkCaller";
import type IFrameworkCalls from "../../PARSE/2-Parse/types/IFrameworkCalls";
import type TFrameworkFlow from "../../PARSE/2-Parse/types/TFrameworkFlow";
import type ISyntaxNode from "../../types/syntax/ISyntaxNode";
import type TStatement from "../../types/syntax/TStatement";
import StatementChildren from "../../utils/StatementChildren";
import CreatedCallbacks from "./helpers/CreatedCallbacks";
import FramedDeclaration from "./helpers/FramedDeclaration";
import Linkage from "../../utils/Linkage";

/** One file of the run, with its syntax */
interface IFactsSource {
  readonly sourceFile: string;
  readonly program: IProgramSyntax;
}

/** A function the run defines, and the file that defines it */
interface IDefinedFunction {
  readonly syntax: IFunctionDeclarationSyntax;
  readonly sourceFile: string;
  readonly symbol: IFunctionSymbol;
}

/** Where a declaration or a framework starts a function: before any function runs */
const BEFORE_MAIN = "";

/** A variable declaration with no initializer, in a function body or at file scope */
type TCreation = Extract<TStatement, { kind: "variableDeclaration" }>;

const NO_FACTS: IFunctionDefinitions = {
  errors: [],
  needs: [],
  callNeeds: [],
  exits: [],
};

/** A cycle's facts only grow, over a finite set of parts; this bounds a defect */
const MOST_WALKS = 64;

class DefinitionFacts implements IDefinitionFacts {
  private readonly functions = new Map<string, IDefinedFunction>();

  /** Each function a function, or a declaration or framework (`BEFORE_MAIN`), calls or hands over */
  private readonly starts = new Map<string, Set<string>>();

  /** The functions nothing in the run starts, decided once every file is indexed */
  private entryPoints: ReadonlyMap<string, TEntryReason> | null = null;

  /** Each expression or declaration that hands functions over, and the functions */
  private readonly handovers = new Map<
    ISyntaxNode,
    readonly IFunctionSymbol[]
  >();

  /** Each member's expressions and declarations that hand functions over */
  private readonly handoversOf = new Map<
    IProgramMember["declaration"],
    ISyntaxNode[]
  >();

  /** Each handover a walk has checked */
  private readonly checked = new Set<ISyntaxNode>();

  /**
   * Each name a framework's file uses in a way that was not read, with the
   * first file that uses it so: the program's function by one may be called
   * from anywhere
   */
  private readonly unfollowed = new Map<string, string>();

  private readonly callers: IFrameworkBody[] = [];

  /** Each function the run names as a value, which a callback value may hold */
  private readonly values = new Map<string, IFunctionSymbol>();

  private readonly settled = new Map<string, IFunctionDefinitions>();

  /** Each function whose walk is under way, with its facts so far */
  private readonly underWay = new Map<string, IFunctionDefinitions>();

  /** For each walk under way, innermost last: the functions under way whose facts so far it read */
  private readonly provisionalReads: Set<string>[] = [];

  private readonly contexts = new Map<string, IAnalysisContext>();

  /** The run's files, indexed the first time a file's analysis asks */
  private sourcesToIndex: readonly IFactsSource[] | null;

  private constructor(
    sources: readonly IFactsSource[],
    private readonly contextOf: (sourceFile: string) => IAnalysisContext,
    private readonly framework: IFrameworkCalls,
    private readonly database: string | null,
    private readonly definitions: readonly IFrameworkDefinition[],
  ) {
    this.sourcesToIndex = sources;
  }

  /**
   * The facts of every function in `sources`, each file's context from
   * `contextOf`. Nothing is read until a file's analysis asks, so an error
   * reading another file is reported against the file whose analysis asked.
   */
  static of(
    sources: readonly IFactsSource[],
    contextOf: (sourceFile: string) => IAnalysisContext,
    framework: IFrameworkCalls,
    build: {
      readonly database: string | null;
      readonly definitions: readonly IFrameworkDefinition[];
    },
  ): DefinitionFacts {
    return new DefinitionFacts(
      sources,
      contextOf,
      framework,
      build.database,
      build.definitions,
    );
  }

  compileDatabase(): string | null {
    return this.database;
  }

  definedElsewhere(cName: string): IFrameworkDefinition | null {
    return this.definitions.find((defined) => defined.name === cName) ?? null;
  }

  unfollowedIn(callee: IFunctionSymbol): string | null {
    this.indexAll();
    return this.unfollowed.get(callee.fullyQualifiedCName) ?? null;
  }

  entryPointReason(callee: IFunctionSymbol): TEntryReason | null {
    this.indexAll();
    this.entryPoints ??= this.findEntryPoints();
    return this.entryPoints.get(callee.fullyQualifiedCName) ?? null;
  }

  handedOverAt(node: ISyntaxNode): readonly IFunctionSymbol[] {
    this.indexAll();
    const handed = this.handovers.get(node) ?? [];
    if (handed.length > 0) this.checked.add(node);
    return handed;
  }

  uncheckedHandoversIn(
    declaration: IProgramMember["declaration"],
  ): readonly ISyntaxNode[] {
    this.indexAll();
    return (this.handoversOf.get(declaration) ?? []).filter(
      (node) => !this.checked.has(node),
    );
  }

  /**
   * The functions nothing else starts, and those a framework's file may
   * call from anywhere; then every function none of them, no declaration
   * and no framework reaches, through calls and handovers
   */
  private findEntryPoints(): ReadonlyMap<string, TEntryReason> {
    const startedByAnother = this.startedByAnother();
    const entries = new Map<string, TEntryReason>();
    for (const name of this.functions.keys()) {
      // A framework's calls of a function its file uses in a way that was
      // not read are not credited: that nothing starts it follows from that
      if (name === "main") entries.set(name, "main");
      else if (this.unfollowed.has(name)) entries.set(name, "unfollowed");
      else if (!startedByAnother.has(name)) entries.set(name, "notStarted");
    }
    const reached = this.reachedFrom([
      ...entries.keys(),
      ...(this.starts.get(BEFORE_MAIN) ?? []),
    ]);
    for (const name of this.functions.keys()) {
      if (!reached.has(name)) entries.set(name, "notReached");
    }
    return entries;
  }

  /** Each function something other than itself starts */
  private startedByAnother(): ReadonlySet<string> {
    const started = new Set<string>();
    for (const [from, names] of this.starts) {
      for (const name of names) if (name !== from) started.add(name);
    }
    return started;
  }

  /** `first`, and each function they start, through calls and handovers */
  private reachedFrom(first: readonly string[]): ReadonlySet<string> {
    const reached = new Set<string>();
    const queue = [...first];
    for (let next = queue.pop(); next !== undefined; next = queue.pop()) {
      if (reached.has(next)) continue;
      reached.add(next);
      queue.push(...(this.starts.get(next) ?? []));
    }
    return reached;
  }

  /** `from` calls or hands over `name` */
  private start(from: string, name: string): void {
    const started = this.starts.get(from);
    if (started === undefined) this.starts.set(from, new Set([name]));
    else started.add(name);
  }

  /** `node`, in `declaration`, hands `functions` over */
  private handOver(
    node: ISyntaxNode,
    functions: readonly IFunctionSymbol[],
    declaration: IProgramMember["declaration"],
    from: string,
  ): void {
    if (functions.length === 0) return;
    for (const value of functions) {
      this.values.set(value.fullyQualifiedCName, value);
      this.start(from, value.fullyQualifiedCName);
    }
    this.handovers.set(node, functions);
    const held = this.handoversOf.get(declaration);
    if (held === undefined) this.handoversOf.set(declaration, [node]);
    else held.push(node);
  }

  frameworkCallers(): readonly IFrameworkBody[] {
    this.indexAll();
    return this.callers;
  }

  of(callee: IFunctionSymbol): IFunctionDefinitions | null {
    this.indexAll();
    const name = callee.fullyQualifiedCName;
    const settled = this.settled.get(name);
    if (settled !== undefined) return settled;
    const soFar = this.underWay.get(name);
    if (soFar !== undefined) {
      this.provisionalReads.at(-1)?.add(name);
      return soFar;
    }
    const defined = this.functions.get(name);
    return defined === undefined ? null : this.walk(name, defined);
  }

  ofCallback(type: IFunctionSymbol): IFunctionDefinitions | null {
    this.indexAll();
    const held = [...this.values.values()].filter((value) =>
      CallbackSignature.matches(type, value),
    );
    if (held.length === 0) return null;
    return DefinitionFacts.anyOf(
      held.map((value) => this.of(value) ?? NO_FACTS),
    );
  }

  /**
   * The facts of a call of any one of several functions: every need of each,
   * a part defined where each defines it, and undefined where any leaves it so
   */
  private static anyOf(
    all: readonly IFunctionDefinitions[],
  ): IFunctionDefinitions {
    const exitId = (exit: IDefinitionExit): string =>
      `${JSON.stringify(exit.place)}#${exit.path}`;
    const exits = new Map<string, IDefinitionExit>();
    const definedBy = new Map<string, number>();
    for (const facts of all) {
      const defines = new Set<string>();
      for (const exit of facts.exits) {
        const id = exitId(exit);
        if (!exit.defined) {
          exits.set(id, exit);
          continue;
        }
        defines.add(id);
        if (!exits.has(id)) exits.set(id, exit);
      }
      for (const id of defines) definedBy.set(id, (definedBy.get(id) ?? 0) + 1);
    }
    return {
      errors: [],
      needs: all.flatMap((facts) => facts.needs),
      callNeeds: all.flatMap((facts) => facts.callNeeds),
      exits: [...exits]
        .filter(
          ([id, exit]) => !exit.defined || definedBy.get(id) === all.length,
        )
        .map(([, exit]) => exit),
    };
  }

  private walk(name: string, defined: IDefinedFunction): IFunctionDefinitions {
    this.underWay.set(name, NO_FACTS);
    let facts: IFunctionDefinitions;
    let read: Set<string>;
    for (let walks = 0; ; walks++) {
      invariant(walks < MOST_WALKS, `the facts of '${name}' settle`);
      this.provisionalReads.push(new Set());
      facts = new InitializationAnalyzer(
        this.context(defined.sourceFile),
        this,
      ).definitionsOf(defined.syntax, defined.symbol);
      read = this.provisionalReads.pop()!;
      const soFar = this.underWay.get(name)!;
      if (!read.has(name) || DefinitionFacts.same(soFar, facts)) break;
      this.underWay.set(name, DefinitionFacts.soFar(facts));
    }
    this.underWay.delete(name);
    read.delete(name);
    if (read.size === 0) {
      this.settled.set(name, facts);
    } else {
      // Facts it read are still being decided, and so are its own
      for (const other of read) this.provisionalReads.at(-1)?.add(other);
    }
    return facts;
  }

  /** What a recursive call reads of a walk under way: its needs, and what it leaves undefined */
  private static soFar(facts: IFunctionDefinitions): IFunctionDefinitions {
    return {
      errors: [],
      needs: facts.needs,
      callNeeds: facts.callNeeds,
      exits: facts.exits.filter((exit) => !exit.defined),
    };
  }

  private static same(
    before: IFunctionDefinitions,
    after: IFunctionDefinitions,
  ): boolean {
    const needs = (facts: IFunctionDefinitions): string[] =>
      facts.needs
        .map(
          (need) =>
            `${JSON.stringify(need.place)}#${need.path}@${need.at.line}:${need.at.column}`,
        )
        .sort((a, b) => a.localeCompare(b));
    const undefinedExits = (facts: IFunctionDefinitions): string[] =>
      facts.exits
        .filter((exit) => !exit.defined)
        .map((exit) => `${JSON.stringify(exit.place)}#${exit.path}`)
        .sort((a, b) => a.localeCompare(b));
    return (
      needs(before).join("\n") === needs(after).join("\n") &&
      undefinedExits(before).join("\n") === undefinedExits(after).join("\n")
    );
  }

  private context(sourceFile: string): IAnalysisContext {
    let context = this.contexts.get(sourceFile);
    if (context === undefined) {
      context = this.contextOf(sourceFile);
      this.contexts.set(sourceFile, context);
    }
    return context;
  }

  // ========================================================================
  // The run's functions, and who calls them
  // ========================================================================

  private indexAll(): void {
    const sources = this.sourcesToIndex;
    if (sources === null) return;
    this.sourcesToIndex = null;
    for (const source of sources) this.index(source);
    this.indexFramework();
  }

  /**
   * Each call a framework's function makes of one of the program's
   * functions, by its C name. A call of a function the linker keeps inside
   * its own file, or with as many arguments as it has no parameters, calls
   * another function by that name, and the name was not read: as for any
   * use of a name that was not read, none of the file's calls of it is
   * credited, and the function is an entry point.
   */
  private indexFramework(): void {
    for (const use of this.framework.unfollowed) {
      this.unfollow(use.name, use.file);
    }
    const reachingAnother = this.callsReachingAnother();
    for (const [call, { file }] of reachingAnother) {
      this.unfollow(call.callee, file);
    }
    const calleesReachingAnother =
      DefinitionFacts.calleesByFile(reachingAnother);
    for (const caller of this.framework.callers) {
      this.indexCaller(
        caller,
        reachingAnother,
        calleesReachingAnother.get(caller.file) ?? new Map(),
      );
    }
  }

  /**
   * Each call a framework's function makes by the name of one of the
   * program's functions that reaches another function by it, and why, as
   * `reachesAnother` tells
   */
  private callsReachingAnother(): Map<IFrameworkCall, IUncreditedCall> {
    const reaching = new Map<IFrameworkCall, IUncreditedCall>();
    for (const caller of this.framework.callers) {
      for (const [call, callee] of this.callsOfProgram(caller.body)) {
        const why = DefinitionFacts.reachesAnother(call, callee);
        if (why === null) continue;
        reaching.set(call, {
          callee,
          why,
          file: caller.file,
          arguments: call.arguments,
        });
      }
    }
    return reaching;
  }

  /** The program's function each of `calls` names, by the call's file and then by its name */
  private static calleesByFile(
    calls: ReadonlyMap<IFrameworkCall, IUncreditedCall>,
  ): Map<string, Map<string, IFunctionSymbol>> {
    const byFile = new Map<string, Map<string, IFunctionSymbol>>();
    for (const [call, { file, callee }] of calls) {
      const callees = byFile.get(file) ?? new Map<string, IFunctionSymbol>();
      byFile.set(file, callees.set(call.callee, callee));
    }
    return byFile;
  }

  /**
   * Records `caller` with each call of the program's functions it is
   * credited with. The scan's split takes out the rest: a call that
   * reaches another function, from `reachingAnother`, and any other call
   * by a name in `calleesReachingAnother`, which the caller's file uses to
   * call another function, so that cnx does not follow it
   */
  private indexCaller(
    caller: IFrameworkCaller,
    reachingAnother: ReadonlyMap<IFrameworkCall, IUncreditedCall>,
    calleesReachingAnother: ReadonlyMap<string, IFunctionSymbol>,
  ): void {
    const split = FrameworkFlows.split(
      caller.body,
      (call): IUncreditedCall | null =>
        reachingAnother.get(call) ??
        DefinitionFacts.unfollowedCall(
          call,
          caller.file,
          calleesReachingAnother,
        ),
    );
    const callees = new Map(this.callsOfProgram(split.credited));
    if (callees.size === 0) return;
    for (const call of callees.keys()) this.start(BEFORE_MAIN, call.callee);
    this.callers.push({
      name: caller.name,
      file: caller.file,
      flow: split.credited,
      callees,
      uncredited: [...this.ofProgram(caller.uncredited), ...split.uncredited],
    });
  }

  /**
   * `call` in `file`, not credited, when its name is one in
   * `calleesReachingAnother`, which the file uses to call another
   * function; null for a call by any other name
   */
  private static unfollowedCall(
    call: IFrameworkCall,
    file: string,
    calleesReachingAnother: ReadonlyMap<string, IFunctionSymbol>,
  ): IUncreditedCall | null {
    const callee = calleesReachingAnother.get(call.callee);
    if (callee === undefined) return null;
    return { callee, why: "unfollowed", file, arguments: call.arguments };
  }

  /** Each of `calls` that names one of the program's functions, with that function */
  private ofProgram(calls: IFrameworkCaller["uncredited"]): IUncreditedCall[] {
    return calls.flatMap((call) => {
      const callee = this.functions.get(call.callee)?.symbol;
      return callee === undefined ? [] : [{ ...call, callee }];
    });
  }

  /** Each call `flow` makes of one of the program's functions, with that function */
  private *callsOfProgram(
    flow: TFrameworkFlow,
  ): Generator<[IFrameworkCall, IFunctionSymbol], void, undefined> {
    for (const call of FrameworkFlows.calls(flow)) {
      const callee = this.functions.get(call.callee)?.symbol;
      if (callee !== undefined) yield [call, callee];
    }
  }

  /**
   * Why `call` reaches another function than `callee`, by its name: one
   * the linker keeps inside its own file, or with another number of
   * arguments than it has parameters, is another's; null for neither
   */
  private static reachesAnother(
    call: IFrameworkCall,
    callee: IFunctionSymbol,
  ): "private" | "arity" | null {
    if (!Linkage.isExternal(callee)) return "private";
    return call.arguments === callee.parameters.length ? null : "arity";
  }

  /** `name`, which `file` uses in a way that was not read, unless a file before it does */
  private unfollow(name: string, file: string): void {
    if (!this.unfollowed.has(name)) this.unfollowed.set(name, file);
  }

  /** One file's functions, the calls it makes, and the functions it uses as values */
  private index(source: IFactsSource): void {
    const context = this.context(source.sourceFile);
    for (const member of source.program.members) {
      const declaration = member.declaration;
      let from = BEFORE_MAIN;
      if (declaration.kind === "function") {
        const symbol = DefinedFunction.symbolOf(
          member,
          declaration,
          context.program,
        );
        from = symbol.fullyQualifiedCName;
        this.functions.set(from, {
          syntax: declaration,
          sourceFile: source.sourceFile,
          symbol,
        });
        this.indexCreations(member.declaration, declaration, from, context);
      } else if (declaration.kind === "variableDeclaration") {
        this.indexGlobalCreation(member, declaration, context);
      }
      this.indexUses(member, from, context);
    }
  }

  /** Each function a member calls by name, and each it names without a call: a value */
  private indexUses(
    member: IProgramMember,
    from: string,
    context: IAnalysisContext,
  ): void {
    const callees = new Set<TExpression>();
    for (const node of DeclarationParts.of(member.declaration).flatMap(
      ExpressionNodes.of,
    )) {
      if (callees.has(node)) continue;
      const scopePath = OperandTyper.scopePathAt(node.span, context);
      if (node.kind === "postfix") {
        this.indexCalls(node, from, scopePath, callees, context);
      }
      const value = FunctionReference.ofValue(node, scopePath, context);
      if (value !== null) {
        this.handOver(node, [value], member.declaration, from);
      }
    }
  }

  /** A global or scope variable created holding functions (ADR-029), before `main` runs */
  private indexGlobalCreation(
    member: IProgramMember,
    declaration: TCreation,
    context: IAnalysisContext,
  ): void {
    if (declaration.initializer !== null) return;
    const scopePath =
      member.scope === null ? "" : context.program.scopePathOf(member.scope);
    const symbol = context.program.memberOf(scopePath, declaration.name);
    invariant(
      symbol?.kind === "variable",
      `3-Declare declares every variable declared ('${declaration.name}')`,
    );
    this.handOver(
      declaration,
      CreatedCallbacks.of(symbol.type, context),
      member.declaration,
      BEFORE_MAIN,
    );
  }

  /** Each local `fn` declares with no initializer, created holding functions (ADR-029) */
  private indexCreations(
    declaration: IProgramMember["declaration"],
    fn: IFunctionDeclarationSyntax,
    from: string,
    context: IAnalysisContext,
  ): void {
    const pending: TStatement[] = [...fn.body.statements];
    for (let next = pending.pop(); next !== undefined; next = pending.pop()) {
      pending.push(...StatementChildren.of(next));
      const declared =
        next.kind === "for" && next.init?.kind === "variableDeclaration"
          ? next.init
          : next;
      if (
        declared.kind !== "variableDeclaration" ||
        declared.initializer !== null
      ) {
        continue;
      }
      const local = FramedDeclaration.at(declared.nameSpan, context);
      invariant(
        local !== null,
        `1.4 frames every declaration in a function body ('${declared.name}')`,
      );
      this.handOver(
        declared,
        CreatedCallbacks.of(local.type, context),
        declaration,
        from,
      );
    }
  }

  /** Each function a chain calls by name; its callee is no value use */
  private indexCalls(
    node: TExpressionOf<"postfix">,
    from: string,
    scopePath: string,
    callees: Set<TExpression>,
    context: IAnalysisContext,
  ): void {
    if (node.ops[0]?.kind === "call") callees.add(node.primary);
    // A function subscripted is not handed over: no bits or elements of a
    // function exist, which E0856 reports (#2065)
    if (node.ops[0]?.kind === "subscript") callees.add(node.primary);
    for (const call of FunctionReference.callsIn(node, scopePath, context)) {
      if (call.callee !== null && call.named) {
        this.start(from, call.callee.fullyQualifiedCName);
      }
    }
  }
}

export default DefinitionFacts;
