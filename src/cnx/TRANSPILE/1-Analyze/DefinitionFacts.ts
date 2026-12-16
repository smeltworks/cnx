/**
 * ADR-015: each cnx function's definition facts, over every file in the run
 * -- what it needs defined when it is called, and what it defines -- and which
 * functions are entry points.
 *
 * An entry point is a function no cnx call in the run reaches and no cnx
 * code names as a value: an ISR, `main`, a library's uncalled function. No
 * function is one by its name. A function named as a value -- handed over,
 * as a callback to C -- starts with what is defined where it is named: each
 * place that names it checks its needs, as a call does. One named as a type,
 * whose value ADR-029 makes it, is an entry point.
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
import type TSyntaxPart from "../../types/syntax/TSyntaxPart";
import type TExpressionOf from "../../types/syntax/TExpressionOf";
import type TExpression from "../../types/syntax/TExpression";
import type IAnalysisContext from "./types/IAnalysisContext";
import type IDefinitionFacts from "./types/IDefinitionFacts";
import type IFunctionDefinitions from "./types/IFunctionDefinitions";
import type IFrameworkStep from "./types/IFrameworkStep";
import type IFrameworkCalls from "../../PARSE/2-Parse/types/IFrameworkCalls";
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

  private readonly called = new Set<string>();

  /** Each function named as a type, whose value ADR-029 makes it */
  private readonly namedAsType = new Set<string>();

  /** Each expression that names a function as a value, and the function */
  private readonly handovers = new Map<TExpression, IFunctionSymbol>();

  /** Each member's expressions that name a function as a value */
  private readonly handoversOf = new Map<
    IProgramMember["declaration"],
    TExpression[]
  >();

  /** Each handover a walk has checked */
  private readonly checked = new Set<TExpression>();

  /** Each function a framework's file may call from anywhere: a use of its name that was not read */
  private readonly unfollowed = new Set<string>();

  private readonly callers: IFrameworkStep[][] = [];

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
  ): DefinitionFacts {
    return new DefinitionFacts(sources, contextOf, framework);
  }

  isEntryPoint(callee: IFunctionSymbol): boolean {
    this.indexAll();
    const name = callee.fullyQualifiedCName;
    return (
      (!this.called.has(name) && !this.values.has(name)) ||
      this.namedAsType.has(name) ||
      this.unfollowed.has(name)
    );
  }

  handedOverAt(expression: TExpression): IFunctionSymbol | null {
    this.indexAll();
    const handed = this.handovers.get(expression) ?? null;
    if (handed !== null) this.checked.add(expression);
    return handed;
  }

  uncheckedHandoversIn(
    declaration: IProgramMember["declaration"],
  ): readonly TExpression[] {
    this.indexAll();
    return (this.handoversOf.get(declaration) ?? []).filter(
      (expression) => !this.checked.has(expression),
    );
  }

  frameworkCallers(): readonly (readonly IFrameworkStep[])[] {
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
      ).definitionsOf(defined.syntax);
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
   * another function by that name, and the name was not read.
   */
  private indexFramework(): void {
    for (const name of this.framework.unfollowed) {
      if (this.functions.has(name)) this.unfollowed.add(name);
    }
    for (const caller of this.framework.callers) {
      const steps: IFrameworkStep[] = [];
      for (const call of caller.calls) {
        const callee = this.functions.get(call.callee)?.symbol;
        if (callee === undefined) continue;
        if (
          !Linkage.isExternal(callee) ||
          call.arguments !== callee.parameters.length
        ) {
          this.unfollowed.add(call.callee);
          continue;
        }
        this.called.add(call.callee);
        steps.push({ callee, unconditional: call.unconditional });
      }
      if (steps.length > 0) this.callers.push(steps);
    }
  }

  /** One file's functions, the calls it makes, and the functions it uses as values */
  private index(source: IFactsSource): void {
    const context = this.context(source.sourceFile);
    for (const member of source.program.members) {
      const declaration = member.declaration;
      if (declaration.kind === "function") {
        const symbol = DefinedFunction.symbolOf(
          member,
          declaration,
          context.program,
        );
        this.functions.set(symbol.fullyQualifiedCName, {
          syntax: declaration,
          sourceFile: source.sourceFile,
          symbol,
        });
      }
      this.indexUses(member, context);
    }
  }

  /**
   * Each function a member calls by name, and each it uses as a value: named
   * without a call, or named as a type, whose value ADR-029 makes it
   */
  private indexUses(member: IProgramMember, context: IAnalysisContext): void {
    const parts = DeclarationParts.of(member.declaration);
    const callees = new Set<TExpression>();
    for (const node of parts.flatMap(ExpressionNodes.of)) {
      if (callees.has(node)) continue;
      const scopePath = OperandTyper.scopePathAt(node.span, context);
      if (node.kind === "postfix") {
        this.indexCalls(node, scopePath, callees, context);
      }
      this.indexValue(node, member.declaration, scopePath, context);
    }
    const scopePath =
      member.scope === null ? "" : context.program.scopePathOf(member.scope);
    this.indexTypeNames(parts, scopePath, context);
  }

  /** Each function a chain calls by name; its callee is no value use */
  private indexCalls(
    node: TExpressionOf<"postfix">,
    scopePath: string,
    callees: Set<TExpression>,
    context: IAnalysisContext,
  ): void {
    if (node.ops[0]?.kind === "call") callees.add(node.primary);
    for (const call of FunctionReference.callsIn(node, scopePath, context)) {
      if (call.callee !== null && call.named) {
        this.called.add(call.callee.fullyQualifiedCName);
      }
    }
  }

  /** A function named without a call: a value */
  private indexValue(
    node: TExpression,
    declaration: IProgramMember["declaration"],
    scopePath: string,
    context: IAnalysisContext,
  ): void {
    const value = FunctionReference.ofValue(node, scopePath, context);
    if (value === null) return;
    this.values.set(value.fullyQualifiedCName, value);
    this.handovers.set(node, value);
    const held = this.handoversOf.get(declaration);
    if (held === undefined) this.handoversOf.set(declaration, [node]);
    else held.push(node);
  }

  /** A function named as a type, whose value ADR-029 makes it */
  private indexTypeNames(
    parts: readonly TSyntaxPart[],
    scopePath: string,
    context: IAnalysisContext,
  ): void {
    for (const part of ExpressionNodes.typePartsIn(parts)) {
      if (part.kind !== "type") continue;
      const named = FunctionReference.ofTypeText(
        part.type.text,
        scopePath,
        context,
      );
      if (named !== null) this.namedAsType.add(named.fullyQualifiedCName);
    }
  }
}

export default DefinitionFacts;
