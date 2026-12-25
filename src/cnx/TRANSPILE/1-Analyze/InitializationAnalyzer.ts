/**
 * ADR-015: a read of a variable before the program defines it is E0381.
 *
 * One path-precise state for every variable -- a local, a parameter, a
 * global, a scope variable, and each of their parts: a struct's fields, an
 * array's elements not told apart. A part is defined, undefined, or as the
 * caller left it: a global's or a `mut` parameter's, inside a function.
 *
 * Each function gets two facts from one walk of its body: the parts it reads
 * as its caller left them (its needs), and what it leaves defined or
 * undefined on every way out (its exits). A call checks the callee's needs
 * against the caller's state, then applies its exits. A handover -- a
 * function named as a value, or held by a variable from its creation
 * (ADR-029) -- checks the function's needs there, and defines nothing. An
 * entry point -- a function nothing in the run starts -- has no caller, so
 * each need the program's start leaves undefined is E0381.
 */

import { basename } from "node:path";
import DatabaseEntryError from "../../utils/DatabaseEntryError";
import type IFrameworkDefinition from "../../PARSE/2-Parse/types/IFrameworkDefinition";
import CompileDatabaseHelp from "../../utils/CompileDatabaseHelp";
import LengthProperty from "../../utils/LengthProperty";
import LengthSubject from "../../utils/LengthSubject";
import ProgramExpressions from "../../utils/ProgramExpressions";
import type ISourceSpan from "../../types/ISourceSpan";
import type IInitializationError from "./types/IInitializationError";
import type IUnitPart from "./types/IUnitPart";
import type IDeclarationInfo from "./types/IDeclarationInfo";
import ExpressionShape from "../../utils/ExpressionShape";
import StatementChildren from "../../utils/StatementChildren";
import FramedDeclaration from "./helpers/FramedDeclaration";
import type ISyntaxNode from "../../types/syntax/ISyntaxNode";
import type TEntryReason from "./types/TEntryReason";
import DeclarationParts from "../../utils/DeclarationParts";
import type IAssignmentSyntax from "../../types/syntax/IAssignmentSyntax";
import type IFunctionDeclarationSyntax from "../../types/syntax/IFunctionDeclarationSyntax";
import type TPostfixOpSyntax from "../../types/syntax/TPostfixOpSyntax";
import type TSyntaxPart from "../../types/syntax/TSyntaxPart";
import type TExpression from "../../types/syntax/TExpression";
import Termination from "./helpers/Termination";
import SafeDivision from "../../utils/SafeDivision";
import WrittenFields from "../../utils/WrittenFields";
import BindingSite from "../../utils/BindingSite";
import EnumValueResolver from "./EnumValueResolver";
import type IWrittenField from "../../types/IWrittenField";
import type TType from "../../types/TType";
import invariant from "../../utils/invariant";
import type ISourcePosition from "../../utils/types/ISourcePosition";
import type ILocalDeclaration from "../../types/ILocalDeclaration";
import type TChainRoot from "../../types/TChainRoot";
import type IProgramSyntax from "../../types/syntax/IProgramSyntax";
import type TMemberDeclaration from "../../types/syntax/TMemberDeclaration";
import type TStatement from "../../types/syntax/TStatement";
import type IOverflowBounds from "../../types/IOverflowBounds";
import type IAnalysisContext from "./types/IAnalysisContext";
import type IChainCall from "./types/IChainCall";
import type ICCallee from "./types/ICCallee";
import type IDefinitionFacts from "./types/IDefinitionFacts";
import type IDefinitionNeed from "./types/IDefinitionNeed";
import type IFunctionUse from "./types/IFunctionUse";
import type IFrameworkBody from "./types/IFrameworkBody";
import type IUncreditedCall from "./types/IUncreditedCall";
import FrameworkFlowWalk from "./helpers/FrameworkFlowWalk";
import type IFunctionSymbol from "../../types/symbols/IFunctionSymbol";
import type IDefinitionExit from "./types/IDefinitionExit";
import type IDefinitionRead from "./types/IDefinitionRead";
import type IFunctionDefinitions from "./types/IFunctionDefinitions";
import type TDefinitionPlace from "./types/TDefinitionPlace";
import FunctionReference from "./helpers/FunctionReference";
import DefinedFunction from "./helpers/DefinedFunction";
import ArgumentWrite from "./helpers/ArgumentWrite";
import MethodReceiver from "./helpers/MethodReceiver";
import type IMethodWrite from "./types/IMethodWrite";
import CHandleArgument from "./helpers/CHandleArgument";
import OperandTyper from "../../utils/OperandTyper";
import VariableParts from "./helpers/VariableParts";
import type TPartLeaf from "./types/TPartLeaf";
import DeclaredTypeInfo from "../../PARSE/3-Declare/DeclaredTypeInfo";
import ProseList from "../../utils/ProseList";
import ElementLoops from "./helpers/ElementLoops";
import type IConstantEnvironment from "../../utils/types/IConstantEnvironment";
import type IChainStep from "../../types/IChainStep";

/**
 * #2004: what initialization state is kept for -- the declaration 1.4 binds a
 * spelling to: a function-local declaration itself, or a file-scope variable
 * or scope member by its C name
 */
type TInitKey = ILocalDeclaration | string;

/** What 1.3 recorded of a declaration that decides its parts */
type IDeclaredRecord = {
  readonly name: string;
  readonly span: ISourceSpan;
  readonly type: TType;
  /** An array's dimensions, which 1.3 records apart from its element type */
  readonly arrayDimensions?: ReadonlyArray<number | string>;
  readonly overflowBounds: IOverflowBounds | null;
  readonly initialValue?: string | null;
  readonly initializerCallee?: string | null;
  readonly initializerFields?: readonly IWrittenField[] | null;
};

/** A variable a chain names, with the operations after it */
interface IPlace {
  readonly key: TInitKey;
  /** As written, for a diagnostic: `level`, `this.level`, `Meter.level` */
  readonly text: string;
  readonly ops: readonly TPostfixOpSyntax[];
}

/** A part a call reaches in its caller: a global's, or the argument a `mut` parameter is passed */
interface ITarget {
  readonly key: TInitKey;
  /** Each path it may reach; `[*]` stands for any element */
  readonly paths: readonly string[];
  /** Whether it reaches each path whole: no run-time index, no bit range */
  readonly certain: boolean;
  /** The argument as written, or null for a global, which the read names */
  readonly text: string | null;
}

/** The most parts one E0381 names before it counts the rest */
const MOST_NAMED = 8;

/**
 * Where a walk starts a file-level variable: a function's walk as its
 * caller left it, and a file-level declaration's as the program starts
 */
type TEntry = "caller" | "declared";

/** One variable's parts, at one point of a walk */
interface IVariableState {
  readonly declaration: IDeclarationInfo;
  readonly isStringType: boolean;
  /** The declared type, which a chain's subscripts and members walk */
  readonly type: TType;
  /**
   * Every part, by path (`VariableParts`): `""` for the whole variable,
   * `[2].x` in an array of structs; an element split off a `[*]` part joins
   * it where a write names one, and a bit or a character a write names
   * splits its place into all of them, the place left with no state
   */
  readonly parts: string[];
  /** The parts ADR-044 bounds, which E0381 names as bounded */
  readonly bounded: Set<string>;
  /** Each part no program can write, and why, which E0381 says (ADR-015) */
  readonly undefinable: Map<string, string>;
  /** Parts some path to here leaves undefined */
  undefinedParts: Set<string>;
  /** Parts as the caller left them, not yet defined on every path to here */
  unknownParts: Set<string>;
}

type TState = Map<TInitKey, IVariableState>;

/** A callee's exits in a row that leave the paths of one variable alike */
interface IExitRun {
  readonly state: IVariableState;
  readonly defined: boolean;
  /** Whether the exits reach each path whole: no run-time index, no bit range */
  readonly certain: boolean;
  readonly paths: string[];
}

type TForStatement = Extract<TStatement, { kind: "for" }>;

/**
 * Walks 1.2's syntax, not the parse tree (#1991), in source order. A
 * declaration or assignment reads its value before it writes its target, and
 * each branch, loop and switch joins the ways through it: a part is defined
 * after it only where every way through defines it.
 */
class InitializationWalk {
  constructor(private readonly analyzer: InitializationAnalyzer) {}

  /** Whether each `for` loop walked so far writes its counter in its body */
  private readonly counterWritten = new Map<TForStatement, boolean>();

  /** ADR-015: the loops that write every element of an array */
  private readonly elementLoops = new ElementLoops<IPlace>({
    placeOf: (chain) => this.analyzer.placeOf(chain),
    opsOf: (place) => place.ops,
    idOf: (place, ops) => this.analyzer.idOf(place.key, place.text, ops),
    dimensionAt: (place, op) => this.analyzer.dimensionAt(place, op),
    holdsUnitsAt: (place, op) => this.analyzer.holdsUnitsAt(place, op),
    matchesNoCase: (statement) => this.analyzer.matchesNoCase(statement),
    counterWrittenIn: (loop) => this.counterWritten.get(loop) ?? true,
    constantOf: (expression) => this.analyzer.constantOf(expression),
  });

  /** A file-level declaration: what its type and initializer read */
  declaration(declaration: TMemberDeclaration): void {
    for (const part of DeclarationParts.of(declaration)) this.part(part);
    // ADR-029: a global is created before `main` runs, holding its default
    if (declaration.kind === "variableDeclaration") {
      this.analyzer.handover(
        declaration,
        declaration.nameSpan,
        declaration.name,
      );
    }
  }

  /** A function: its signature, its body, and its fall-off end */
  function(fn: IFunctionDeclarationSyntax): void {
    for (const part of DeclarationParts.signature(fn)) this.part(part);
    this.statements(fn.body.statements);
    if (!Termination.anyTerminal(fn.body.statements)) this.analyzer.exitHere();
  }

  private statements(statements: readonly TStatement[]): void {
    for (const statement of statements) {
      this.statement(statement);
    }
  }

  private statement(statement: TStatement): void {
    switch (statement.kind) {
      case "variableDeclaration":
        this.variableDeclaration(statement);
        return;
      case "assignment":
        this.assignment(statement);
        return;
      case "return":
        for (const part of DeclarationParts.statement(statement)) {
          this.part(part);
        }
        this.analyzer.exitHere();
        return;
      case "if":
        this.ifStatement(statement);
        return;
      case "switch":
        this.switchStatement(statement);
        return;
      case "while": {
        this.expression(statement.condition);
        const afterCondition = this.analyzer.cloneState();
        this.statement(statement.body);
        const end = this.endOf(statement.body);
        if (end !== null) this.backToCondition(statement.condition);
        // The body may not run at all
        this.analyzer.restoreState(afterCondition);
        this.analyzer.joinStates([afterCondition, end]);
        return;
      }
      case "for":
        this.forStatement(statement);
        return;
      case "doWhile":
        // The body runs before the condition is read
        this.statements(statement.body.statements);
        this.expression(statement.condition);
        return;
      default:
        for (const part of DeclarationParts.statement(statement)) {
          this.part(part);
        }
        this.statements(StatementChildren.of(statement));
    }
  }

  /** Each arm from the state after the condition; a part is defined after only where both are */
  private ifStatement(statement: Extract<TStatement, { kind: "if" }>): void {
    this.expression(statement.condition);
    const afterCondition = this.analyzer.cloneState();
    this.statement(statement.whenTrue);
    const afterTrue = this.endOf(statement.whenTrue);
    this.analyzer.restoreState(afterCondition);
    if (statement.whenFalse === null) {
      this.analyzer.joinStates([afterTrue, afterCondition]);
      return;
    }
    this.statement(statement.whenFalse);
    this.analyzer.joinStates([afterTrue, this.endOf(statement.whenFalse)]);
  }

  /**
   * Each case runs from the state before the switch, and a default covers
   * what no case matches: a part is defined after only where every way
   * through defines it
   */
  private switchStatement(
    statement: Extract<TStatement, { kind: "switch" }>,
  ): void {
    for (const part of DeclarationParts.statement(statement)) this.part(part);
    const before = this.analyzer.cloneState();
    const bodies = [
      ...statement.cases.map((c) => c.body),
      ...(statement.defaultCase === null ? [] : [statement.defaultCase.body]),
    ];
    const ends: (TState | null)[] = [];
    for (const body of bodies) {
      this.analyzer.restoreState(before);
      this.statements(body.statements);
      ends.push(
        Termination.anyTerminal(body.statements)
          ? null
          : this.analyzer.cloneState(),
      );
    }
    if (this.analyzer.matchesNoCase(statement)) ends.push(before);
    this.analyzer.joinStates(ends);
  }

  /** The state after `statement`, or null where no path runs past it */
  private endOf(statement: TStatement): TState | null {
    return Termination.isTerminal(statement)
      ? null
      : this.analyzer.cloneState();
  }

  /** A loop reads its condition again after its body, in the state the body leaves */
  private backToCondition(condition: TExpression | null): void {
    if (condition !== null) this.expression(condition);
  }

  private forStatement(loop: TForStatement): void {
    // The init runs once, before the condition, whether or not the body does:
    // what it assigns is assigned after the loop (#2034). ADR-015 (#2334): a
    // header's declaration is a local like any other
    if (loop.init?.kind === "variableDeclaration") {
      this.variableDeclaration(loop.init);
    } else if (loop.init) {
      this.assignment(loop.init);
    }
    const beforeLoop = this.analyzer.cloneState();
    if (loop.condition) {
      this.expression(loop.condition);
    }
    const logged = this.analyzer.writeLog.length;
    this.statement(loop.body);
    this.recordCounterWrites(loop, logged);
    // The update runs after the body, and only when the body did (#1726)
    const reachesUpdate = !Termination.isTerminal(loop.body);
    if (loop.update && reachesUpdate) {
      this.assignment(loop.update);
    }
    if (reachesUpdate) this.backToCondition(loop.condition);
    // A loop that certainly runs keeps what its body defined, and defines
    // every element of an array it writes at each index
    const counter = ElementLoops.counterOf(loop);
    if (counter !== null && this.elementLoops.runsOnce(counter)) {
      if (!reachesUpdate) return;
      const defined = new Map<TInitKey, Set<string>>();
      for (const write of this.elementLoops.everyElementWrites(loop)) {
        this.analyzer.defineEvery(
          write.place.key,
          write.place.ops,
          write.every,
          defined,
        );
      }
      for (const leftOut of this.elementLoops.leftOutWrites(loop)) {
        this.analyzer.leaveOut(
          leftOut.place,
          leftOut.value,
          leftOut.redefined,
          defined,
        );
      }
      return;
    }
    const end = reachesUpdate ? this.analyzer.cloneState() : null;
    this.analyzer.restoreState(beforeLoop);
    this.analyzer.joinStates([beforeLoop, end]);
  }

  /** Whether `loop`'s body, walked since the write log held `logged` entries, writes its counter */
  private recordCounterWrites(loop: TForStatement, logged: number): void {
    const counter = ElementLoops.counterOf(loop);
    const key =
      counter === null
        ? undefined
        : this.analyzer.placeAt(null, counter.name, counter.at.span, [])?.key;
    this.counterWritten.set(
      loop,
      key === undefined || this.analyzer.writeLog.slice(logged).includes(key),
    );
  }

  // ========================================================================
  // Declarations and assignments
  // ========================================================================

  /**
   * A local: undefined where it is declared, then its type and initializer
   * are read, then the initializer defines it
   */
  private variableDeclaration(
    statement: Extract<TStatement, { kind: "variableDeclaration" }>,
  ): void {
    const key = this.analyzer.framedDeclaration(statement.nameSpan);
    invariant(
      key !== null,
      `1.4 frames every declaration in a function body ('${statement.name}')`,
    );
    this.analyzer.declareLocal(key, statement.type.kind === "string");
    for (const part of DeclarationParts.statement(statement)) this.part(part);
    if (statement.initializer !== null) {
      this.analyzer.recordWrite(key, [], statement.initializer);
    }
    // ADR-029: created holding its default, which runs from here on
    this.analyzer.handover(statement, statement.nameSpan, statement.name);
  }

  /** The target's write */
  private targetWrite(assignment: IAssignmentSyntax): void {
    const place = this.analyzer.placeOf(assignment.target);
    if (place === null) return;
    this.analyzer.readBoundedHolder(place, assignment.span);
    this.analyzer.recordWrite(place.key, place.ops, assignment.value);
  }

  /**
   * An assignment reads its value before it writes its target (#2035). A
   * compound's value, `t op e`, is where it reads its target (ADR-024)
   */
  private assignment(assignment: IAssignmentSyntax): void {
    this.assignmentParts(assignment);
    this.targetWrite(assignment);
  }

  /** What an assignment reads: its target's subscripts and calls, then its value */
  private assignmentParts(assignment: IAssignmentSyntax): void {
    const head = ExpressionShape.placeHeadOf(assignment.target);
    this.ops(
      head.ops.slice(head.opsConsumed),
      this.analyzer.callsOf(assignment.target),
      assignment.target.span,
    );
    this.expression(assignment.value);
  }

  // ========================================================================
  // Reads
  // ========================================================================

  private part(part: TSyntaxPart): void {
    for (const expr of ProgramExpressions.inPart(part)) this.expression(expr);
  }

  private expression(expr: TExpression): void {
    if (this.analyzer.handover(expr, expr.span, null)) return;
    if (expr.kind === "identifier") {
      this.read(expr.name, expr.span, []);
      return;
    }
    const division = SafeDivision.callOf(expr);
    if (division !== null) {
      this.safeDivision(division.args);
      return;
    }
    if (expr.kind === "ternary") {
      // One arm runs, so a part either leaves undefined stays so
      this.expression(expr.condition);
      this.oneOf([expr.whenTrue, expr.whenFalse]);
      return;
    }
    if (expr.kind === "binary" && InitializationWalk.shortCircuits(expr)) {
      // `&&` or `||` stops after any operand, and an operand runs only after
      // every one before it did, so the state flows through them and the
      // chain ends where any of them leaves it
      const stops = expr.operands.map((operand) => {
        this.expression(operand);
        return this.analyzer.cloneState();
      });
      this.analyzer.joinStates(stops);
      return;
    }
    if (expr.kind === "postfix") {
      this.chain(expr);
      return;
    }
    for (const read of ProgramExpressions.readsIn(expr)) this.expression(read);
  }

  /** A chain: its primary, then each link, a call's arguments among them */
  private chain(expr: Extract<TExpression, { kind: "postfix" }>): void {
    if (this.methodWrite(expr)) return;
    if (expr.primary.kind === "identifier") {
      this.read(expr.primary.name, expr.primary.span, expr.ops, expr);
    } else if (expr.primary.kind === "root") {
      const place = this.analyzer.placeOf(expr);
      if (place !== null) this.analyzer.access(place, expr.span, expr);
    } else {
      this.expression(expr.primary);
    }
    this.ops(expr.ops, this.analyzer.callsOf(expr), expr.span);
  }

  /**
   * ADR-071: a C++ method not `const` may write the object it is called on,
   * as a C function may write what it is passed through a pointer that is not
   * `const`, so the call defines the object rather than reading it: its
   * arguments, then the write, then what the chain does with the result
   */
  private methodWrite(
    expr: Extract<TExpression, { kind: "postfix" }>,
  ): boolean {
    const write = this.analyzer.methodWriteOf(expr);
    if (write === null) return false;
    const place = this.analyzer.placeOf(write.receiver);
    if (place === null) return false;
    const calls = this.analyzer.callsOf(expr);
    this.ops(expr.ops.slice(0, write.callAt + 1), calls, expr.span);
    this.analyzer.recordWrite(place.key, place.ops, null);
    this.ops(expr.ops.slice(write.callAt + 1), calls, expr.span);
    return true;
  }

  /**
   * ADR-051: a safe_div or safe_mod reads every input before it writes its
   * output, which may be one of them: `safe_div(q, q, d, 0)` reads `q` first
   */
  private safeDivision(args: readonly TExpression[]): void {
    const output = SafeDivision.outputVariableOf(args)?.expression;
    for (const arg of args) {
      if (arg !== output) this.expression(arg);
    }
    // A function where the output goes is E0885's, and still a handover
    if (
      output === undefined ||
      this.analyzer.handover(output, output.span, null)
    ) {
      return;
    }
    const place = this.analyzer.placeOf(output);
    if (place === null) return;
    this.ops(place.ops, new Map(), output.span);
    this.analyzer.recordWrite(place.key, place.ops, null);
  }

  /**
   * `branches`, exactly one of which runs, each from the state before them;
   * a part is defined after them only where every one defines it
   */
  private oneOf(branches: readonly TExpression[]): void {
    const before = this.analyzer.cloneState();
    const ends = branches.map((branch) => {
      this.analyzer.restoreState(before);
      this.expression(branch);
      return this.analyzer.cloneState();
    });
    this.analyzer.joinStates(ends);
  }

  /** `&&` and `||` evaluate an operand only when the ones before it leave the result open */
  private static shortCircuits(
    expr: Extract<TExpression, { kind: "binary" }>,
  ): boolean {
    return expr.operators.some(
      (operator) => operator === "&&" || operator === "||",
    );
  }

  private ops(
    ops: readonly TPostfixOpSyntax[],
    calls: ReadonlyMap<TPostfixOpSyntax, IChainCall>,
    at: ISourceSpan,
  ): void {
    for (const op of ops) {
      if (op.kind === "subscript") {
        for (const index of [op.start, op.length]) {
          this.expression(index);
        }
      } else if (op.kind === "call") {
        this.call(calls.get(op), op.arguments, at);
      }
    }
  }

  /**
   * A call: each argument as its parameter takes it -- read, written by a C
   * callee, or handed to a cnx `mut` parameter -- then the callee's facts,
   * then what a C callee writes
   */
  private call(
    chainCall: IChainCall | undefined,
    args: readonly TExpression[],
    at: ISourceSpan,
  ): void {
    const places: (IPlace | null)[] = [];
    const written: IPlace[] = [];
    args.forEach((arg, index) => {
      const kind = this.analyzer.argumentKind(chainCall, index, arg);
      const place = kind === "read" ? null : this.analyzer.placeOf(arg);
      places.push(place);
      if (place === null) {
        this.expression(arg);
        return;
      }
      this.ops(place.ops, this.analyzer.callsOf(arg), arg.span);
      if (kind === "write") written.push(place);
    });
    if (chainCall !== undefined) this.analyzer.applyCall(chainCall, places, at);
    for (const place of written) {
      this.analyzer.recordWrite(place.key, place.ops, null);
    }
  }

  /** A read of `name`, followed by `ops`: `chain`, as written */
  private read(
    name: string,
    at: ISourceSpan,
    ops: readonly TPostfixOpSyntax[],
    chain: TExpression | null = null,
  ): void {
    const place = this.analyzer.placeAt(null, name, at, ops);
    if (place !== null) this.analyzer.access(place, at, chain);
  }
}

/**
 * ADR-015: E0381 for each file, from each function's facts, and a walk of
 * one function's body for its facts
 */
class InitializationAnalyzer {
  /** #1456: handed in rather than read off shared state. */
  constructor(
    private readonly context: IAnalysisContext,
    private readonly facts: IDefinitionFacts,
  ) {}

  private errors: IInitializationError[] = [];
  /** Each variable and position an error has been reported at (`report`) */
  private readonly reportedAt = new Set<string>();

  private states: TState = new Map();

  private entry: TEntry = "caller";

  /** Why the entry point being checked starts with only initializers, for its reads' help; null otherwise */
  private startReason: string | null = null;

  /** The framework's function whose ways the walk follows, where its calls that are not credited can say why a read is undefined */
  private walkedBody: IFrameworkBody | null = null;

  /** The state at each way out of the function being walked */
  private exits: TState[] = [];

  private needs: IDefinitionNeed[] = [];
  /** Each need's place, path and site, so one is recorded once */
  private readonly needIds = new Set<string>();

  /** Each parameter of the function being walked whose argument it may write, by its position */
  private readonly mutParameters = new Map<ILocalDeclaration, number>();

  private functionName = "";

  /** An identity for each local a loop writes, to compare two writes */
  private readonly localIds = new Map<ILocalDeclaration, string>();

  /** The constants the file sees, for a subscript that folds */
  private constants: IConstantEnvironment | null = null;

  /** Each variable written so far in the walk, in order, for a loop to ask whether its body writes its counter */
  public readonly writeLog: TInitKey[] = [];

  /** E0381 for this file: each function's own, an entry point's needs, and each file-level declaration's */
  public analyze(program: IProgramSyntax): IInitializationError[] {
    const reported: IInitializationError[] = [];
    for (const member of program.members) {
      const declaration = member.declaration;
      if (declaration.kind !== "function") {
        reported.push(...this.declarationErrors(declaration));
        continue;
      }
      const symbol = DefinedFunction.symbolOf(
        member,
        declaration,
        this.context.program,
      );
      const facts = this.facts.of(symbol);
      invariant(facts !== null, `the run has the body of '${symbol.name}'`);
      reported.push(...facts.errors);
      const reason = this.facts.entryPointReason(symbol);
      if (reason !== null) {
        reported.push(
          ...this.unmetAtStart(
            facts.needs,
            InitializationAnalyzer.startOf(symbol.name, reason, {
              database: this.facts.compileDatabase(),
              definedElsewhere: this.facts.definedElsewhere(
                symbol.fullyQualifiedCName,
              ),
              unfollowedIn: this.facts.unfollowedIn(symbol),
            }),
          ),
        );
      }
    }
    for (const body of this.facts.frameworkCallers()) {
      reported.push(...this.unmetAlong(body));
    }
    // Each function and declaration above was walked: a handover no walk
    // checked would leave its function no entry point and its needs unread
    for (const member of program.members) {
      const missed = this.facts.uncheckedHandoversIn(member.declaration)[0];
      invariant(
        missed === undefined,
        `a walk checks the handover at ${missed?.span.line}:${missed?.span.column}`,
      );
    }
    // ADR-044's provenance is recorded for the reports 2.1 keeps (`ReadCauses`)
    return InitializationAnalyzer.once(reported);
  }

  /** Each error once: two ways to one read report it alike */
  private static once(
    errors: readonly IInitializationError[],
  ): IInitializationError[] {
    const seen = new Set<string>();
    return errors.filter((error) => {
      const id = `${error.span.line}:${error.span.column}:${error.code}:${error.message}`;
      if (seen.has(id)) return false;
      seen.add(id);
      return true;
    });
  }

  /**
   * One function's facts, from a walk of its body in its own file. A
   * parameter has them where a call may write its argument, which is what
   * its callers ask (`argumentKind`); any other has a value from the start.
   */
  public definitionsOf(
    fn: IFunctionDeclarationSyntax,
    symbol: IFunctionSymbol,
  ): IFunctionDefinitions {
    this.begin("caller");
    this.functionName = fn.name;
    fn.parameters?.forEach((parameter, index) => {
      if (!ArgumentWrite.byFunction(symbol, index)) return;
      const key = this.framedDeclaration(parameter.nameSpan);
      invariant(key !== null, `1.4 frames parameter '${parameter.name}'`);
      this.states.set(key, this.stateFor(key, "caller", false));
      this.mutParameters.set(key, index);
    });
    new InitializationWalk(this).function(fn);
    return {
      errors: this.errors,
      needs: this.needs,
      callNeeds: InitializationAnalyzer.callNeedsOf(this.needs),
      exits: this.exitFacts(),
    };
  }

  /** E0381 in a file-level declaration's type or initializer, as the program starts */
  private declarationErrors(
    declaration: TMemberDeclaration,
  ): IInitializationError[] {
    this.begin("declared");
    this.functionName = "";
    new InitializationWalk(this).declaration(declaration);
    return this.errors;
  }

  /**
   * A handover at `at`: each function `node` names as a value, or creates
   * `holder` holding (ADR-029), may run from here on, so each part it needs
   * is checked here, as a call checks it. It defines nothing here: nothing
   * says when the function runs. False where `node` hands nothing over.
   */
  public handover(
    node: ISyntaxNode,
    at: ISourceSpan,
    holder: string | null,
  ): boolean {
    const handed = this.facts.handedOverAt(node);
    for (const fn of handed) {
      const facts = this.facts.of(fn);
      if (facts === null) continue;
      this.checkCallNeeds(
        facts.callNeeds,
        {
          name: fn.name,
          handover: true,
          holder,
          beforeMain: this.functionName === "",
        },
        [],
        at,
      );
    }
    return handed.length > 0;
  }

  private begin(entry: TEntry): void {
    this.entry = entry;
    this.errors = [];
    this.reportedAt.clear();
    this.states = new Map();
    this.exits = [];
    this.needs = [];
    this.needIds.clear();
    this.writeLog.length = 0;
    this.mutParameters.clear();
    this.startReason = null;
    this.walkedBody = null;
  }

  // ========================================================================
  // Places
  // ========================================================================

  /** The declaration 1.4 framed for a declaring identifier, by its span */
  public framedDeclaration(identifier: {
    line: number;
    column: number;
  }): ILocalDeclaration | null {
    return FramedDeclaration.at(identifier, this.context);
  }

  /** The place `chain` names, as `placeAt` resolves its head */
  public placeOf(chain: TExpression): IPlace | null {
    const head = ExpressionShape.placeHeadOf(chain);
    if (!head.identifier) return null;
    return this.placeAt(
      head.root,
      head.identifier.name,
      head.identifier.span,
      head.ops.slice(head.opsConsumed),
    );
  }

  /**
   * The variable `name` followed by `ops` names at `at`: a local, a global or
   * a scope variable, written bare, with `this.` or `global.`, or as
   * `Scope.member`; null for anything else
   */
  public placeAt(
    root: TChainRoot,
    name: string,
    at: ISourcePosition,
    ops: readonly TPostfixOpSyntax[],
  ): IPlace | null {
    const binding = this.context.program.bindValue(
      this.context.sourceFile,
      root,
      name,
      at,
    );
    const text = root === null ? name : `${root}.${name}`;
    if (binding?.kind === "local") {
      return { key: binding.declaration, text, ops };
    }
    if (binding?.kind === "variable") {
      return { key: binding.symbol.fullyQualifiedCName, text, ops };
    }
    if (binding?.kind === "scope") {
      // `Scope.member` (ADR-016 has no nested scopes)
      const first = ops[0];
      if (first?.kind !== "member") return null;
      const symbol = this.context.program.memberOf(
        binding.scopePath,
        first.name,
      );
      if (symbol?.kind !== "variable") return null;
      return {
        key: symbol.fullyQualifiedCName,
        text: `${text}.${first.name}`,
        ops: ops.slice(1),
      };
    }
    return null;
  }

  /** Each call in `chain`, by its operation */
  /** The write a C++ method call makes to its object (MethodReceiver), or null */
  public methodWriteOf(
    expr: Extract<TExpression, { kind: "postfix" }>,
  ): IMethodWrite | null {
    return MethodReceiver.writeOf(expr, this.context);
  }

  public callsOf(chain: TExpression): Map<TPostfixOpSyntax, IChainCall> {
    if (chain.kind !== "postfix") return new Map();
    const scopePath = OperandTyper.scopePathAt(chain.span, this.context);
    return new Map(
      FunctionReference.callsIn(chain, scopePath, this.context).map((call) => [
        call.call,
        call,
      ]),
    );
  }

  // ========================================================================
  // State
  // ========================================================================

  /** A local where it is declared: every part undefined */
  public declareLocal(key: ILocalDeclaration, isStringType: boolean): void {
    this.states.set(key, this.stateFor(key, "declared", isStringType, true));
  }

  /**
   * `record`'s parts at the start of a walk: each as the caller left it, or
   * as the program starts -- its initializer's, and undefined without one
   */
  private stateFor(
    record: IDeclaredRecord,
    entry: TEntry,
    isStringType: boolean,
    unwritten: boolean = false,
  ): IVariableState {
    const type = VariableParts.declaredType(
      record.type,
      record.arrayDimensions,
    );
    const partList = VariableParts.of(
      type,
      this.partLeafOf(record),
      this.context,
    );
    const parts = [...partList.parts];
    const bounded = new Set(partList.bounded);
    const undefinable = new Map(partList.undefinable);
    const written = !unwritten && record.initialValue != null;
    const fields = record.initializerFields ?? null;
    const undefinedParts =
      entry === "caller"
        ? []
        : parts.filter(
            (part) =>
              !written ||
              (bounded.has(part) && WrittenFields.leavesOut(fields, part)),
          );
    return {
      declaration: {
        name: record.name,
        line: record.span.line,
        column: record.span.column,
      },
      isStringType,
      type,
      parts,
      bounded,
      undefinable,
      undefinedParts: new Set(undefinedParts),
      unknownParts: new Set(entry === "caller" ? parts : []),
    };
  }

  /**
   * What each element of `record` is tracked as: a bounded place's one part;
   * the pointer, for a variable C holds through one (a handle, a `c_`
   * variable), whatever the fields of the struct it points to; else its fields
   */
  private partLeafOf(record: IDeclaredRecord): TPartLeaf {
    if (record.overflowBounds !== null) return "bounded";
    const heldAsPointer = DeclaredTypeInfo.heldAsPointer(
      {
        ...record,
        initialValue: record.initialValue ?? null,
        initializerCallee: record.initializerCallee ?? null,
      },
      this.context.symbolTable,
    );
    return heldAsPointer ? "pointer" : "fields";
  }

  /** `key`'s state now, tracking a file-level variable at its first touch */
  private stateOf(key: TInitKey): IVariableState | undefined {
    const state = this.states.get(key);
    if (state !== undefined || typeof key !== "string") return state;
    const entered = this.entryState(key);
    if (entered !== undefined) this.states.set(key, entered);
    return entered;
  }

  /**
   * A file-level variable as the walk starts it; undefined for a local, which
   * a state that does not hold it has not declared yet
   */
  private entryState(key: TInitKey): IVariableState | undefined {
    if (typeof key !== "string") return undefined;
    const symbol = this.context.program.symbolByCName(key);
    if (symbol?.kind !== "variable") return undefined;
    return this.stateFor(
      {
        ...symbol,
        initialValue: symbol.initialValue ?? null,
        initializerFields: symbol.initializerFields ?? null,
      },
      this.entry,
      symbol.type.kind === "string",
    );
  }

  public cloneState(): TState {
    return new Map(
      [...this.states].map(([key, state]) => [
        key,
        InitializationAnalyzer.copy(state),
      ]),
    );
  }

  /**
   * The state as `saved` held it. A variable it does not hold is a local
   * declared since, out of scope now, or a file-level one first touched
   * since, as the walk started it
   */
  public restoreState(saved: TState): void {
    this.states = new Map(
      [...saved].map(([key, state]) => [
        key,
        InitializationAnalyzer.copy(state),
      ]),
    );
  }

  /**
   * The state after a join of `ends`, the states each way into it ends in,
   * null for one no path runs past: a part is defined only where every way
   * in defines it, and undefined where any leaves it undefined. With no way
   * in, nothing changes.
   */
  public joinStates(ends: readonly (TState | null)[]): void {
    const reaching = ends.filter((end) => end !== null);
    if (reaching.length === 0) return;
    const keys = new Set(reaching.flatMap((end) => [...end.keys()]));
    const joined: TState = new Map();
    for (const key of keys) {
      const states = reaching
        .map((end) => end.get(key) ?? this.entryState(key))
        .filter((state) => state !== undefined);
      if (states.length === 0) continue;
      const parts = InitializationAnalyzer.align(states, this.context);
      const undefinedParts = new Set(
        states.flatMap((state) => [...state.undefinedParts]),
      );
      const unknownParts = new Set(
        states
          .flatMap((state) => [...state.unknownParts])
          .filter((part) => !undefinedParts.has(part)),
      );
      joined.set(key, { ...states[0], parts, undefinedParts, unknownParts });
    }
    this.states = joined;
  }

  private static copy(state: IVariableState): IVariableState {
    return {
      ...state,
      parts: [...state.parts],
      undefinedParts: new Set(state.undefinedParts),
      unknownParts: new Set(state.unknownParts),
    };
  }

  /**
   * Whether a switch has a way through no case: it has no `default` and is
   * not on an enum. A switch on an enum with no `default` names every member
   * (ADR-025, E0714), so some case runs.
   */
  public matchesNoCase(
    statement: Extract<TStatement, { kind: "switch" }>,
  ): boolean {
    if (statement.defaultCase !== null) return false;
    return (
      new EnumValueResolver(this.context).classify(statement.subject).kind !==
      "enum"
    );
  }

  // ========================================================================
  // Reads and writes
  // ========================================================================

  /**
   * A read of `place`: E0381 at the first part it reaches that is undefined,
   * else a need for each part it reaches as the caller left it
   */
  public access(
    place: IPlace,
    at: ISourceSpan,
    chain: TExpression | null = null,
  ): void {
    const property = this.propertyStep(place, chain);
    if (property !== undefined && this.readsShapeOnly(property)) return;
    const state = this.stateOf(place.key);
    if (state === undefined) return;
    const reach = this.reachOf(state, place.ops);
    const first = place.ops[0];
    const read: IDefinitionRead = {
      text: place.text,
      // `name.value_char_count` reads `name`, which has no field by that name
      field:
        first?.kind === "member" && !(property && place.ops.length === 1)
          ? first.name
          : null,
      written: InitializationAnalyzer.writtenOf(place.text, place.ops),
      span: at,
      sourceFile: this.context.sourceFile,
      functionName: this.functionName,
    };
    // A read of a struct's field reads the struct: it is used only once
    // every field is written (ADR-015)
    this.readParts(
      place.key,
      state,
      reach.structs ?? reach.paths,
      read,
      at,
      null,
    );
  }

  /**
   * A read of the parts `paths` reach: E0381 at the first that is
   * undefined, else a need for each as the caller left it
   */
  private readParts(
    key: TInitKey,
    state: IVariableState,
    paths: readonly string[],
    read: IDefinitionRead,
    at: ISourceSpan,
    through: IFunctionUse | null,
    values: readonly string[] = paths,
  ): void {
    const reached = VariableParts.reached(state.parts, paths);
    const undefinedPart = reached.find((part) =>
      state.undefinedParts.has(part),
    );
    // The element a constant index read, not every one `[*]` stands for
    const narrowed = (part: string): string =>
      paths.length === 1 ? VariableParts.narrow(part, paths[0]) : part;
    if (undefinedPart !== undefined) {
      this.report(key, state, paths, read, at, through, values);
      return;
    }
    for (const part of reached) {
      if (state.unknownParts.has(part)) {
        const value =
          values.find((path) => VariableParts.overlaps(path, part)) ?? part;
        this.need(key, narrowed(part), read, at, through, value);
      }
    }
  }

  /** `key` and `ops` as cnx writes them, the binding told apart, for two writes to compare */
  public idOf(
    key: TInitKey,
    text: string,
    ops: readonly TPostfixOpSyntax[],
  ): string {
    let id = typeof key === "string" ? key : this.localIds.get(key);
    if (id === undefined) {
      id = `local#${this.localIds.size}`;
      this.localIds.set(key as ILocalDeclaration, id);
    }
    return `${id}|${InitializationAnalyzer.writtenOf(text, ops)}`;
  }

  /** The dimension subscript `op` of `place` indexes, or undefined */
  public dimensionAt(
    place: IPlace,
    op: TPostfixOpSyntax,
  ): number | string | undefined {
    const state = this.stateOf(place.key);
    if (state === undefined) return undefined;
    return this.reachOf(state, place.ops).dimensions.get(op);
  }

  /** Whether subscript `op` of `place` names bits or characters, not elements */
  public holdsUnitsAt(place: IPlace, op: TPostfixOpSyntax): boolean {
    const state = this.stateOf(place.key);
    if (state === undefined) return false;
    return this.reachOf(state, place.ops).unitOp === op;
  }

  /** The parts `ops`, a chain through `state`'s variable, reaches */
  private reachOf(
    state: IVariableState,
    ops: readonly TPostfixOpSyntax[],
    everyElement: ReadonlySet<TPostfixOpSyntax> = new Set(),
  ): ReturnType<typeof VariableParts.reach> {
    return VariableParts.reach(
      state.type,
      ops,
      this.context,
      this.constantsOf(),
      everyElement,
    );
  }

  /** `expression`'s value when it folds to a whole number, else null */
  public constantOf(expression: TExpression): number | null {
    return VariableParts.constantOf(expression, this.constantsOf());
  }

  private constantsOf(): IConstantEnvironment {
    this.constants ??= VariableParts.environment(this.context);
    return this.constants;
  }

  /** `root` and `ops` as cnx writes them, up to the first call: `buf[i].x` */
  private static writtenOf(
    root: string,
    ops: readonly TPostfixOpSyntax[],
  ): string {
    let written = root;
    for (const op of ops) {
      if (op.kind === "call" || op.kind === "missing") break;
      if (op.kind === "member") {
        written += `.${op.name}`;
      } else {
        const length =
          op.length.kind === "literal" && op.length.text === "1"
            ? ""
            : `, ${op.length.written}`;
        written += `[${op.start.written}${length}]`;
      }
    }
    return written;
  }

  /**
   * The typer's step for the property `place` ends in, read off `chain`, the
   * read as written; undefined when it ends in none, and a field named like
   * a property is a field
   */
  private propertyStep(
    place: IPlace,
    chain: TExpression | null,
  ): IChainStep | undefined {
    const last = place.ops.at(-1);
    if (last?.kind !== "member" || chain?.kind !== "postfix") return undefined;
    return [...OperandTyper.chainOf(chain, this.context).steps]
      .reverse()
      .find((each) => each.property === last.name);
  }

  /**
   * Whether a property reads the declared shape, never the value: ADR-045's
   * `.capacity` and `.size` of a string's buffer, and an ADR-058 length
   * that `LengthProperty`'s rule answers without running, which is every
   * `.type_*` and `.memory_*` one and a `.value_*` one of an array
   */
  private readsShapeOnly(step: IChainStep): boolean {
    const name = LengthProperty.parse(step.property ?? "");
    if (name?.kind !== "value") return true;
    const subject = LengthSubject.of(
      step,
      LengthSubject.structTest(
        (cName) => this.context.program.symbolByCName(cName),
        OperandTyper.headerReader(this.context),
      ),
    );
    if (subject === null) return false;
    return !LengthProperty.readsAtRuntime(LengthProperty.rule(name, subject));
  }

  /** A part as the caller left it, which this function's caller must define */
  private need(
    key: TInitKey,
    path: string,
    read: IDefinitionRead,
    at: ISourceSpan,
    through: IFunctionUse | null,
    value: string,
  ): void {
    const place = this.definitionPlaceOf(key);
    if (place === null) return;
    const id = `${InitializationAnalyzer.placeId(place)}|${path}|${at.line}:${at.column}`;
    if (this.needIds.has(id)) return;
    this.needIds.add(id);
    this.needs.push({ place, path, value, at, read, through });
  }

  /** The first need of each part as each spelling reads it (`IFunctionDefinitions.callNeeds`) */
  private static callNeedsOf(
    needs: readonly IDefinitionNeed[],
  ): IDefinitionNeed[] {
    const seen = new Set<string>();
    return needs.filter((need) => {
      const id = [
        InitializationAnalyzer.placeId(need.place),
        need.path,
        need.read.text,
        need.read.field ?? "",
      ].join("|");
      if (seen.has(id)) return false;
      seen.add(id);
      return true;
    });
  }

  /** What a fact about `key` is about, or null for a local's */
  private definitionPlaceOf(key: TInitKey): TDefinitionPlace | null {
    if (typeof key === "string") return { kind: "variable", cName: key };
    const index = this.mutParameters.get(key);
    return index === undefined ? null : { kind: "parameter", index };
  }

  private static placeId(place: TDefinitionPlace): string {
    return place.kind === "variable" ? `v:${place.cName}` : `p:${place.index}`;
  }

  /**
   * A write of `value` through `ops` (null: a value written whole): it
   * defines the parts it certainly reaches -- not an element at a run-time
   * index, nor a bit range -- except those a struct initializer leaves out,
   * which are undefined after it wherever it may land
   */
  public recordWrite(
    key: TInitKey,
    ops: readonly TPostfixOpSyntax[],
    value: TExpression | null,
  ): void {
    const state = this.stateOf(key);
    if (state === undefined) return;
    if (ops.some((op) => op.kind === "call")) return;
    this.writeLog.push(key);
    const reach = this.reachOf(state, ops);
    if (reach.certain) this.define(state, reach.paths);
    InitializationAnalyzer.undefineLeftOut(
      state,
      reach.paths,
      value,
      state.parts,
    );
  }

  /**
   * ADR-044: a write of bits of a bounded place reduces the whole result
   * into its bounds, so it reads the place first, which must be defined
   * then; nothing it writes is new, since a bounded place is not split
   */
  public readBoundedHolder(place: IPlace, at: ISourceSpan): void {
    const state = this.stateOf(place.key);
    if (state === undefined) return;
    const reach = this.reachOf(state, place.ops);
    const holders = reach.unitHolders;
    if (holders === null || reach.unitOp === null) return;
    if (!holders.some((holder) => state.bounded.has(holder))) return;
    const unit = place.ops.indexOf(reach.unitOp);
    this.access({ ...place, ops: place.ops.slice(0, unit) }, at);
  }

  /**
   * Every element of the array `ops` reaches is defined, through
   * `everyElement`'s subscripts; the parts that were not are added to
   * `defined` under `key`
   */
  public defineEvery(
    key: TInitKey,
    ops: readonly TPostfixOpSyntax[],
    everyElement: ReadonlySet<TPostfixOpSyntax>,
    defined: Map<TInitKey, Set<string>>,
  ): void {
    const state = this.stateOf(key);
    if (state === undefined) return;
    const reach = this.reachOf(state, ops, everyElement);
    if (!reach.certain) return;
    const changed = defined.get(key) ?? new Set<string>();
    defined.set(key, changed);
    this.define(state, reach.paths, changed);
  }

  /**
   * A loop's initializer `value`, stored at `place` on a path through its
   * body: of the parts `defined` holds, which the loop's every-element
   * writes defined, those it leaves out are undefined again, but for the
   * members `redefined` names
   */
  public leaveOut(
    place: IPlace,
    value: TExpression,
    redefined: readonly string[],
    defined: ReadonlyMap<TInitKey, ReadonlySet<string>>,
  ): void {
    const state = this.stateOf(place.key);
    const fresh = defined.get(place.key);
    if (state === undefined || fresh === undefined) return;
    const reach = this.reachOf(state, place.ops);
    InitializationAnalyzer.undefineLeftOut(
      state,
      reach.paths,
      value,
      [...fresh],
      redefined,
    );
  }

  /**
   * Of `parts`, the bounded ones at `paths` that `value`, a struct
   * initializer, leaves out are undefined, but for those under a member
   * `redefined` names
   */
  private static undefineLeftOut(
    state: IVariableState,
    paths: readonly string[],
    value: TExpression | null,
    parts: readonly string[],
    redefined: readonly string[] = [],
  ): void {
    const fields = WrittenFields.of(value);
    if (fields === null) return;
    const bounded = parts.filter((part) => state.bounded.has(part));
    for (const [part, relative] of VariableParts.relatives(bounded, paths)) {
      if (redefined.some((member) => VariableParts.covers(member, relative))) {
        continue;
      }
      if (WrittenFields.leavesOut(fields, relative)) {
        InitializationAnalyzer.undefine(state, part);
      }
    }
  }

  /** The parts at or under `paths` are defined; each that was not is added to `changed` */
  private define(
    state: IVariableState,
    paths: readonly string[],
    changed?: Set<string>,
  ): void {
    InitializationAnalyzer.split(state, paths, this.context);
    for (const part of VariableParts.covered(state.parts, paths)) {
      const wasUndefined = state.undefinedParts.delete(part);
      const wasUnknown = state.unknownParts.delete(part);
      if (wasUndefined || wasUnknown) changed?.add(part);
    }
  }

  /**
   * Each element `paths` name split off a `[*]` part, as that part stands;
   * then each bit or character they name split off the place that holds
   * it, which keeps no state of its own. A bounded place is not split: a
   * write of its bits reads it whole (ADR-044).
   */
  private static split(
    state: IVariableState,
    paths: readonly string[],
    context: IAnalysisContext,
  ): void {
    for (const [split, from] of VariableParts.splits(state.parts, paths)) {
      InitializationAnalyzer.inherit(state, split, from);
    }
    const units = VariableParts.unitSplits(state.parts, paths, (holder) =>
      state.bounded.has(holder)
        ? null
        : VariableParts.unitCount(state.type, holder, context),
    );
    for (const [unit, holder] of units) {
      InitializationAnalyzer.inherit(state, unit, holder);
    }
    for (const holder of new Set(units.map((pair) => pair[1]))) {
      state.undefinedParts.delete(holder);
      state.unknownParts.delete(holder);
    }
  }

  /** `split`, a new part, as `from`, the part it is split from, stands */
  private static inherit(
    state: IVariableState,
    split: string,
    from: string,
  ): void {
    state.parts.push(split);
    if (state.undefinedParts.has(from)) state.undefinedParts.add(split);
    if (state.unknownParts.has(from)) state.unknownParts.add(split);
    if (state.bounded.has(from)) state.bounded.add(split);
    const why = state.undefinable.get(from);
    if (why !== undefined) state.undefinable.set(split, why);
  }

  /**
   * `states` with the same parts: each splits off what another has split.
   * Membership is a set, which a split adds to: a `u8[65536]` buffer has a
   * part per element, and a scan of them for each is 4 billion comparisons
   */
  private static align(
    states: readonly IVariableState[],
    context: IAnalysisContext,
  ): string[] {
    const parts = [...new Set(states.flatMap((state) => state.parts))];
    for (const state of states) {
      const has = new Set(state.parts);
      InitializationAnalyzer.split(
        state,
        parts.filter((part) => !has.has(part)),
        context,
      );
    }
    return parts;
  }

  private static undefine(state: IVariableState, part: string): void {
    state.undefinedParts.add(part);
    state.unknownParts.delete(part);
  }

  // ========================================================================
  // Calls
  // ========================================================================

  /**
   * How a call takes argument `index`: read; written by a C callee, the
   * out-parameter convention, unless it is a handle passed by value, whose
   * pointer is the value the callee reads, as a `cstring` is for a cnx one,
   * `mut` or not (ADR-046, #1609); or handed to any other cnx `mut`
   * parameter, whose facts the callee's say -- for a call through a callback
   * value, the facts of the functions it may hold, and where the run uses
   * none as a value, nothing says what it writes, so it reads them.
   */
  public argumentKind(
    chainCall: IChainCall | undefined,
    index: number,
    arg: TExpression,
  ): "read" | "write" | "mut" {
    if (chainCall === undefined) return "read";
    if (!ArgumentWrite.writes(chainCall, index, this.context)) return "read";
    if (chainCall.cCallee !== null) {
      return this.passesHandle(chainCall.cCallee, index, arg)
        ? "read"
        : "write";
    }
    if (chainCall.callee === null) return "write";
    return this.factsOf(chainCall) === null && !chainCall.named
      ? "read"
      : "mut";
  }

  /** Whether `arg` is a C handle, a pointer, that the callee takes by value */
  private passesHandle(
    callee: ICCallee,
    index: number,
    arg: TExpression,
  ): boolean {
    if (this.placeOf(arg) === null) return false;
    return CHandleArgument.isPointerPassedByValue(
      callee,
      index,
      arg,
      this.context,
    );
  }

  /**
   * The callee's facts at a call: each part it needs is checked against the
   * caller's state -- E0381 at the call where it is undefined, a need of the
   * caller's where the caller's caller left it -- then what it defines, or
   * leaves undefined, is so after the call
   */
  /**
   * The facts of what a call reaches: a function it names, or any function
   * a callback value it calls through may hold; null for a C callee, and
   * where nothing says
   */
  private factsOf(chainCall: IChainCall): IFunctionDefinitions | null {
    const callee = chainCall.callee;
    if (callee === null) return null;
    return chainCall.named
      ? this.facts.of(callee)
      : this.facts.ofCallback(callee);
  }

  public applyCall(
    chainCall: IChainCall,
    places: ReadonlyArray<IPlace | null>,
    at: ISourceSpan,
  ): void {
    const facts = this.factsOf(chainCall);
    if (facts === null) return;
    this.checkCallNeeds(
      facts.callNeeds,
      {
        name: chainCall.calledAs,
        handover: false,
        holder: null,
        beforeMain: false,
      },
      places,
      at,
    );
    this.applyExits(facts.exits, places);
  }

  /**
   * Every part the callee needs of one variable is checked together, so its
   * error names each one the call finds undefined
   */
  private checkCallNeeds(
    needs: IFunctionDefinitions["callNeeds"],
    through: IFunctionUse,
    places: ReadonlyArray<IPlace | null>,
    at: ISourceSpan,
  ): void {
    const grouped = new Map<
      TInitKey,
      { target: ITarget; need: IDefinitionNeed; values: string[] }
    >();
    for (const need of needs) {
      const target = this.targetOf(need.place, need.path, places);
      if (target === null) continue;
      const values =
        this.targetOf(need.place, need.value, places)?.paths ?? target.paths;
      const held = grouped.get(target.key);
      if (held === undefined) {
        grouped.set(target.key, { target, need, values: [...values] });
        continue;
      }
      held.target = {
        ...held.target,
        paths: [...held.target.paths, ...target.paths],
      };
      held.values.push(...values);
    }
    for (const group of grouped.values()) {
      this.checkNeed(group.target, group.need, through, at, group.values);
    }
  }

  /**
   * What the callee leaves each place it reaches: defined, or not. The exits
   * in a row that one variable's parts leave alike are applied together: a
   * `u8[46080]` buffer has an exit per element, and a split and a cover of
   * its parts for each is two billion comparisons.
   */
  private applyExits(
    exits: IFunctionDefinitions["exits"],
    places: ReadonlyArray<IPlace | null>,
  ): void {
    const pending: IExitRun[] = [];
    for (const exit of exits) {
      // A `mut` parameter's place is found through the state the exits before it leave
      if (exit.place.kind !== "variable") this.applyRuns(pending.splice(0));
      const target = this.targetOf(exit.place, exit.path, places);
      const state = target === null ? undefined : this.stateOf(target.key);
      if (target === null || state === undefined) continue;
      this.writeLog.push(target.key);
      const last = pending.at(-1);
      if (
        last?.state === state &&
        last.defined === exit.defined &&
        last.certain === target.certain
      ) {
        last.paths.push(...target.paths);
      } else {
        pending.push({
          state,
          defined: exit.defined,
          certain: target.certain,
          paths: [...target.paths],
        });
      }
    }
    this.applyRuns(pending);
  }

  /** Each run of exits, in order */
  private applyRuns(runs: readonly IExitRun[]): void {
    for (const run of runs) {
      if (run.defined) {
        if (run.certain) this.define(run.state, run.paths);
        continue;
      }
      InitializationAnalyzer.split(run.state, run.paths, this.context);
      for (const part of VariableParts.covered(run.state.parts, run.paths)) {
        InitializationAnalyzer.undefine(run.state, part);
      }
    }
  }

  /** The part in the caller a fact about `place` and `path` is about */
  private targetOf(
    place: TDefinitionPlace,
    path: string,
    places: ReadonlyArray<IPlace | null>,
  ): ITarget | null {
    if (place.kind === "variable") {
      return { key: place.cName, paths: [path], certain: true, text: null };
    }
    const arg = places[place.index];
    if (arg === undefined || arg === null) return null;
    const state = this.stateOf(arg.key);
    if (state === undefined) return null;
    const reach = this.reachOf(state, arg.ops);
    return {
      key: arg.key,
      paths: reach.paths.map((outer) => VariableParts.join(outer, path)),
      certain: reach.certain,
      text: arg.text,
    };
  }

  private checkNeed(
    target: ITarget,
    need: IDefinitionNeed,
    through: IFunctionUse,
    at: ISourceSpan,
    values: readonly string[],
  ): void {
    const state = this.stateOf(target.key);
    if (state === undefined) return;
    const read =
      target.text === null
        ? need.read
        : {
            ...need.read,
            text: target.text,
            field: null,
            written: target.text,
          };
    this.readParts(target.key, state, target.paths, read, at, through, values);
  }

  // ========================================================================
  // Exits
  // ========================================================================

  /** A way out of the function being walked: a `return`, or its fall-off end */
  public exitHere(): void {
    this.exits.push(this.cloneState());
  }

  /**
   * What every way out defines, and what some way out leaves undefined, of
   * each global and `mut` parameter
   */
  private exitFacts(): IDefinitionExit[] {
    if (this.exits.length === 0) return [];
    const keys = new Set(this.exits.flatMap((exit) => [...exit.keys()]));
    const facts: IDefinitionExit[] = [];
    for (const key of keys) {
      const place = this.definitionPlaceOf(key);
      if (place === null) continue;
      const states = this.exits.map(
        (exit) => exit.get(key) ?? this.entryState(key),
      );
      const parts = InitializationAnalyzer.align(
        states.filter((state) => state !== undefined),
        this.context,
      );
      // A place split into its bits or characters has no state of its own
      for (const path of VariableParts.leaves(parts)) {
        if (states.some((state) => state?.undefinedParts.has(path))) {
          facts.push({ place, path, defined: false });
        } else if (
          states.every(
            (state) => state !== undefined && !state.unknownParts.has(path),
          )
        ) {
          facts.push({ place, path, defined: true });
        }
      }
    }
    return facts;
  }

  // ========================================================================
  // Entry points
  // ========================================================================

  /** E0381 for each need of an entry point that the program's start leaves undefined */
  private unmetAtStart(
    needs: readonly IDefinitionNeed[],
    startReason: string | null,
  ): IInitializationError[] {
    this.begin("declared");
    this.startReason = startReason;
    this.reportUnmet(needs);
    return this.errors;
  }

  /**
   * Why an entry point starts with only what initializers define, as a help
   * says it. ADR-010: a database could have shown what the build's own files
   * call, so where the run found none the help says so, and where it found
   * one, that no file it lists calls the function, which file uses its name
   * in a way cnx does not follow, or which file it lists defines the
   * function itself, so that the framework's calls of it are not the
   * program's.
   */
  private static startOf(
    name: string,
    reason: TEntryReason,
    build: {
      readonly database: string | null;
      readonly definedElsewhere: IFrameworkDefinition | null;
      readonly unfollowedIn: string | null;
    },
  ): string | null {
    if (reason === "main") return null;
    const database = build.database;
    const start = `'${name}' starts with only what initializers define: ${InitializationAnalyzer.entryWhy(reason, build)}`;
    if (database === null) return `${start}. ${CompileDatabaseHelp.NONE_FOUND}`;
    const elsewhere = build.definedElsewhere;
    if (elsewhere === null) return start;
    const file = DatabaseEntryError.fileOf(database, elsewhere.file);
    return `${start}. ${file}, at ${basename(database)}:${elsewhere.line}, defines '${elsewhere.name}' too, so the framework's calls of it are not credited; if it is an old copy of this program's output, remove it or rebuild it`;
  }

  /** Why an entry point that `main` is not is one, as `startOf` says it */
  private static entryWhy(
    reason: Exclude<TEntryReason, "main">,
    build: {
      readonly database: string | null;
      readonly unfollowedIn: string | null;
    },
  ): string {
    switch (reason) {
      case "notStarted":
        return build.database === null
          ? "nothing else in the program calls it or hands it over"
          : "nothing else in the program calls it or hands it over, and no file the compile database lists calls it";
      case "notReached":
        return "only functions that nothing else in the program starts call it or hand it over";
      case "unfollowed":
        invariant(
          build.unfollowedIn !== null,
          "the run has the file that uses an unfollowed name",
        );
        return `${build.unfollowedIn} uses its name in a way cnx does not follow`;
    }
  }

  /**
   * E0381 for each need of a call a framework's function makes, of a
   * function this file defines, that a way to the call may leave undefined.
   * The walk starts where the program starts, and each call defines what
   * its callee defines on the ways on from it. A body too large to walk
   * whole has each of its calls checked where the program starts instead,
   * which no way to the call leaves less defined.
   */
  private unmetAlong(body: IFrameworkBody): IInitializationError[] {
    this.begin("declared");
    this.walkedBody = body;
    const start = this.cloneState();
    const walked = FrameworkFlowWalk.run(body.flow, start, {
      call: (call, state) => this.frameworkCall(body.callees.get(call), state),
      join: (states) => {
        this.joinStates(states);
        return this.cloneState();
      },
      same: (a, b) => this.sameStates(a, b),
    });
    if (!walked) {
      // What the cut-off walk reported is unmet from the start too, and is
      // reported again there, with why it was checked from there
      this.begin("declared");
      for (const callee of new Set(body.callees.values())) {
        this.startReason = `'${callee.name}' is checked as if nothing ran before it: '${body.name}' in ${body.file}, which calls it, has more ways through it than cnx follows`;
        this.frameworkCall(callee, start);
      }
    }
    return this.errors;
  }

  /** The state after a framework's call of `callee`, none of the program's when undefined, from `state` */
  private frameworkCall(
    callee: IFunctionSymbol | undefined,
    state: TState,
  ): TState {
    this.restoreState(state);
    const facts = callee === undefined ? null : this.facts.of(callee);
    if (callee !== undefined && facts !== null) {
      if (callee.sourceFile === this.context.sourceFile) {
        this.reportUnmet(facts.needs);
      }
      this.applyExits(facts.exits, []);
    }
    return this.cloneState();
  }

  /** Each variable's state, as `state` holds it or the walk starts it */
  private statesOf(states: readonly TState[]): Map<TInitKey, IVariableState[]> {
    const keys = new Set(states.flatMap((state) => [...state.keys()]));
    const held = new Map<TInitKey, IVariableState[]>();
    for (const key of keys) {
      const each = states.map(
        (state) => state.get(key) ?? this.entryState(key),
      );
      if (each.every((one) => one !== undefined)) held.set(key, each);
    }
    return held;
  }

  /** Whether `a` and `b` leave the same parts undefined, and the same unknown */
  private sameStates(a: TState, b: TState): boolean {
    for (const pair of this.statesOf([a, b]).values()) {
      InitializationAnalyzer.align(pair, this.context);
      const [left, right] = pair;
      if (
        !InitializationAnalyzer.sameParts(
          left.undefinedParts,
          right.undefinedParts,
        ) ||
        !InitializationAnalyzer.sameParts(left.unknownParts, right.unknownParts)
      ) {
        return false;
      }
    }
    return true;
  }

  private static sameParts(
    a: ReadonlySet<string>,
    b: ReadonlySet<string>,
  ): boolean {
    return a.size === b.size && [...a].every((part) => b.has(part));
  }

  /** E0381 for each need of a variable the walk so far leaves undefined */
  private reportUnmet(needs: readonly IDefinitionNeed[]): void {
    // The needs of one read, each part of a variable it reads, together
    const reads = new Map<
      string,
      {
        cName: string;
        need: IDefinitionNeed;
        paths: string[];
        values: string[];
      }
    >();
    for (const need of needs) {
      if (need.place.kind !== "variable") continue;
      const id = `${need.place.cName}|${need.at.line}:${need.at.column}|${InitializationAnalyzer.useId(need.through)}`;
      const held = reads.get(id);
      if (held === undefined) {
        reads.set(id, {
          cName: need.place.cName,
          need,
          paths: [need.path],
          values: [need.value],
        });
      } else {
        held.paths.push(need.path);
        held.values.push(need.value);
      }
    }
    for (const read of reads.values()) {
      const state = this.stateOf(read.cName);
      if (state === undefined) continue;
      const undefinedPart = VariableParts.reached(state.parts, read.paths).find(
        (part) => state.undefinedParts.has(part),
      );
      if (undefinedPart === undefined) continue;
      this.report(
        read.cName,
        state,
        read.paths,
        read.need.read,
        read.need.at,
        read.need.through,
        read.values,
      );
    }
  }

  // ========================================================================
  // Error Reporting
  // ========================================================================

  /**
   * E0381 for `part` of `key`, reached by `read` at `at` -- the read itself,
   * or a call (`through`) that leads to it
   */
  private report(
    key: TInitKey,
    state: IVariableState,
    paths: readonly string[],
    read: IDefinitionRead,
    at: ISourceSpan,
    through: IFunctionUse | null,
    values: readonly string[] = paths,
  ): void {
    // One error for a variable at one position, whichever of its parts
    // each path or need found undefined there
    const variable =
      typeof key === "string"
        ? key
        : `${state.declaration.line}:${state.declaration.column}`;
    const id = `${variable}|${at.line}:${at.column}`;
    if (this.reportedAt.has(id)) return;
    this.reportedAt.add(id);
    // A place split into its bits or characters is no part of its own
    const leaves = VariableParts.leaves(state.parts);
    const reached = VariableParts.reached(leaves, paths);
    const undefinedParts = reached.filter((part) =>
      state.undefinedParts.has(part),
    );
    const bounded = state.bounded.has(undefinedParts[0]);
    // The value the read uses is one part -- a variable, a field, an element
    // -- or a struct or an array of several, each named where unwritten
    const whole = VariableParts.reached(leaves, values);
    const onePart =
      whole.length === 1 &&
      values.some(
        (value) => VariableParts.relativeTo(whole[0], value) !== null,
      );
    const described = onePart
      ? InitializationAnalyzer.describePart(
          read,
          paths,
          undefinedParts[0],
          bounded,
          through,
        )
      : InitializationAnalyzer.describeValue(
          read,
          values,
          whole,
          new Set(undefinedParts),
          through,
          (part) => VariableParts.unitAt(state.type, part, this.context),
        );
    // A global another file declares is about that file's declaration
    const declaredAt =
      typeof key === "string"
        ? BindingSite.ofCName(key, this.context, "variable")
        : BindingSite.ofSpan(state.declaration, this.context);
    // A part no program can write says why: no write here would define it
    const undefinable = [
      ...new Set(
        undefinedParts.flatMap((part) => state.undefinable.get(part) ?? []),
      ),
    ];
    this.errors.push({
      code: "E0381",
      variable: described.name,
      span: at,
      declaration: state.declaration,
      declaredAt,
      mayBeUninitialized: false,
      adr: bounded ? "044" : "015",
      message: [described.message, ...undefinable].join("; "),
      helpText: InitializationAnalyzer.helpOf(
        described.name,
        read,
        bounded && onePart,
        through,
        state.declaration.name,
        this.reasonFor(key, undefinedParts, described.name),
      ),
      cause: {
        read: `${read.sourceFile}|${read.span.line}:${read.span.column}|${variable}`,
        use: InitializationAnalyzer.useOf(through),
        adr: bounded ? "044" : "015",
      },
    });
  }

  /**
   * A read of one part: named as cnx spells it, the element a constant
   * index read in place of `[*]`, or the variable where no constant names it
   */
  private static describePart(
    read: IDefinitionRead,
    paths: readonly string[],
    part: string,
    bounded: boolean,
    through: IFunctionUse | null,
  ): { name: string; message: string } {
    const narrowed =
      paths.length === 1 ? VariableParts.narrow(part, paths[0]) : part;
    const shown = VariableParts.display(read.text, narrowed);
    const spelled = !VariableParts.namesAnyElement(shown);
    const name = spelled ? shown : read.text;
    return {
      name,
      message: InitializationAnalyzer.messageOf(
        name,
        read,
        spelled ? part : "",
        bounded,
        through,
      ),
    };
  }

  /**
   * A read of a value of several parts -- a struct, which a read of any of
   * its fields reads, or an array read whole or at a run-time index --
   * naming the value and each part of it not yet written (ADR-015)
   */
  private static describeValue(
    read: IDefinitionRead,
    paths: readonly string[],
    reached: readonly string[],
    undefinedParts: ReadonlySet<string>,
    through: IFunctionUse | null,
    unitOf: (part: string) => IUnitPart | null,
  ): { name: string; message: string } {
    const common = VariableParts.commonPath(paths).split(".");
    const anyAt = common.indexOf("[*]");
    const unit = (anyAt === -1 ? common : common.slice(0, anyAt)).join(".");
    const name = VariableParts.display(read.text, unit);
    const unwritten = VariableParts.summarize(unit, reached, (part) =>
      undefinedParts.has(part),
    );
    const listsFields = unwritten.some(
      (part) => !(VariableParts.relativeTo(unit, part) ?? "").startsWith("["),
    );
    const none = undefinedParts.size === reached.length;
    const lead =
      through === null
        ? `use of '${read.written}'`
        : `${InitializationAnalyzer.leadOf(through)} '${read.written}'`;
    const subject = read.written === name ? "it" : `'${name}'`;
    const named = InitializationAnalyzer.namesOf(read.text, unwritten, unitOf);
    const detail =
      listsFields || !none
        ? `: ${ProseList.join(named.names, MOST_NAMED)} ${named.plural ? "are" : "is"} not written`
        : "";
    if (through === null && subject === "it" && none) {
      return {
        name,
        message: `use of uninitialized variable '${name}'${detail}`,
      };
    }
    return {
      name,
      message: `${lead} before ${subject} is ${none ? "" : "fully "}defined${detail}`,
    };
  }

  /**
   * Each of `unwritten` as an error names it: a field or an element by how
   * cnx spells it, and a run of bits or characters of one place as a range,
   * `bits 4 to 7 of 'flags'`; and whether they are more than one
   */
  private static namesOf(
    text: string,
    unwritten: readonly string[],
    unitOf: (part: string) => IUnitPart | null,
  ): { names: string[]; plural: boolean } {
    const names: string[] = [];
    let plural = unwritten.length > 1;
    let run: { first: IUnitPart; last: IUnitPart } | null = null;
    const close = (): void => {
      if (run === null) return;
      const holder = `'${VariableParts.display(text, run.first.holder)}'`;
      const many = run.last.index > run.first.index;
      if (many) plural = true;
      names.push(
        many
          ? `${run.first.noun}s ${run.first.index} to ${run.last.index} of ${holder}`
          : `${run.first.noun} ${run.first.index} of ${holder}`,
      );
      run = null;
    };
    for (const part of unwritten) {
      const unit = unitOf(part);
      if (
        unit !== null &&
        run?.last.holder === unit.holder &&
        run.last.index + 1 === unit.index
      ) {
        run.last = unit;
        continue;
      }
      close();
      if (unit !== null) {
        run = { first: unit, last: unit };
        continue;
      }
      names.push(InitializationAnalyzer.nameOfPart(text, part));
    }
    close();
    return { names, plural };
  }

  /** One unwritten part as an error names it */
  private static nameOfPart(text: string, part: string): string {
    if (!VariableParts.namesAnyElement(part)) {
      return `'${VariableParts.display(text, part)}'`;
    }
    const holder = part.slice(0, part.indexOf("[*]")).replace(/\.$/, "");
    return `an element of '${VariableParts.display(text, holder)}' no constant names`;
  }

  private static messageOf(
    name: string,
    read: IDefinitionRead,
    part: string,
    bounded: boolean,
    through: IFunctionUse | null,
  ): string {
    if (through !== null) {
      const lead = InitializationAnalyzer.leadOf(through);
      return bounded
        ? `${lead} bounded '${name}' before it is written`
        : `${lead} '${name}' before it is defined`;
    }
    if (!bounded) {
      return part === "" || read.written === name
        ? `use of uninitialized variable '${name}'`
        : `use of '${read.written}' reads '${name}' before it is defined`;
    }
    return part === "" || read.written === name
      ? `use of bounded '${name}' before it is written`
      : `use of '${read.written}' reads bounded '${name}' before it is written`;
  }

  /**
   * Why a read is checked where it is, as a help says it: the start's
   * reason, and each call the walked framework function makes that is not
   * credited, where its callee defines every part `parts` of `key` the read
   * finds undefined, named `name`
   */
  private reasonFor(
    key: TInitKey,
    parts: readonly string[],
    name: string,
  ): string | null {
    const reasons = [
      this.startReason,
      ...this.uncreditedDefining(key, parts, name),
    ].filter((reason) => reason !== null);
    return reasons.length === 0 ? null : reasons.join(". ");
  }

  /** Each uncredited call of the walked framework function whose callee defines `parts` of `key`, as a help says it, once */
  private uncreditedDefining(
    key: TInitKey,
    parts: readonly string[],
    name: string,
  ): string[] {
    const body = this.walkedBody;
    if (body === null) return [];
    const said = new Set<string>();
    for (const call of body.uncredited) {
      if (!this.defines(call.callee, key, parts)) continue;
      said.add(
        `'${body.name}' in ${body.file} calls '${call.callee.name}', which defines '${name}', but that call is not credited: ${InitializationAnalyzer.uncreditedBecause(call)}`,
      );
    }
    return [...said];
  }

  /** Whether every way out of `callee` leaves each of `parts` of `key` defined, as the last of its exits to reach the part says */
  private defines(
    callee: IFunctionSymbol,
    key: TInitKey,
    parts: readonly string[],
  ): boolean {
    const facts = this.facts.of(callee);
    invariant(facts !== null, `the run has the body of '${callee.name}'`);
    return parts.every((part) => {
      let defined = false;
      for (const exit of facts.exits) {
        if (
          exit.place.kind === "variable" &&
          exit.place.cName === key &&
          VariableParts.covers(exit.path, part)
        ) {
          defined = exit.defined;
        }
      }
      return defined;
    });
  }

  /** Why a framework's call by `call.callee`'s name does not count as a call of it, as a help says it */
  private static uncreditedBecause(call: IUncreditedCall): string {
    const name = call.callee.name;
    switch (call.why) {
      case "unfollowed":
        return `${call.file} uses the name '${name}' in a way cnx does not follow`;
      case "own":
        return `${call.file} declares a '${name}' of its own, which the call reaches`;
      case "local":
        return `the call reaches a parameter or local named '${name}' in ${call.file}`;
      case "private":
        return `'${name}' is private to its file, so the call reaches another function by its name`;
      case "arity":
        return `the call passes ${InitializationAnalyzer.argumentCount(call.arguments)}, and '${name}' takes ${InitializationAnalyzer.argumentCount(call.callee.parameters.length)}`;
    }
  }

  /** `count` arguments, in words */
  private static argumentCount(count: number): string {
    return count === 1 ? "1 argument" : `${count} arguments`;
  }

  private static helpOf(
    name: string,
    read: IDefinitionRead,
    bounded: boolean,
    through: IFunctionUse | null,
    declared: string,
    startReason: string | null,
  ): string | undefined {
    if (through === null) {
      const helps = [
        startReason,
        bounded
          ? `A bounded place is defined by an initializer or by a write: give '${name}' a value where '${declared}' is declared`
          : null,
      ].filter((help) => help !== null);
      return helps.length === 0 ? undefined : helps.join(". ");
    }
    const file = read.sourceFile.slice(
      Math.max(
        read.sourceFile.lastIndexOf("/"),
        read.sourceFile.lastIndexOf("\\"),
      ) + 1,
    );
    const where = `'${read.functionName}' reads '${name}' at ${file}:${read.span.line}:${read.span.column}`;
    const site = InitializationAnalyzer.siteHelpOf(where, through);
    return startReason === null ? site : `${startReason}. ${site}`;
  }

  /** What a help says of the read a use leads to, and how to define it first */
  private static siteHelpOf(where: string, through: IFunctionUse): string {
    if (through.beforeMain) {
      return `${where}, and may run before \`main\` does, where only initializers have written anything; give it an initializer where it is declared`;
    }
    return through.handover
      ? `${where}, and may run from this line on; define it before this line, or give it an initializer where it is declared`
      : `${where}; define it before this call, or give it an initializer where it is declared`;
  }

  /** How a message names the use that leads to a read */
  private static leadOf(through: IFunctionUse): string {
    if (through.holder !== null) {
      return `'${through.name}', which '${through.holder}' holds from here, reads`;
    }
    return through.handover
      ? `'${through.name}', handed over here, reads`
      : `call to '${through.name}' reads`;
  }

  /** How a site reaches the read it leads to, as a help names it */
  private static useOf(through: IFunctionUse | null): string {
    if (through === null) return "the read";
    if (through.holder !== null) {
      return `'${through.holder}' holding '${through.name}'`;
    }
    return through.handover
      ? `the handover of '${through.name}'`
      : `the call to '${through.name}'`;
  }

  /** A use, told apart from the read itself and from the other kind of use */
  private static useId(through: IFunctionUse | null): string {
    if (through === null) return "";
    return `${through.handover ? "handover" : "call"}:${through.name}:${through.holder ?? ""}`;
  }
}

export default InitializationAnalyzer;
