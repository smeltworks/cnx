/**
 * Initialization Analyzer
 * Detects use of uninitialized variables (Rust-style E0381 errors)
 *
 * Phases:
 * 1. Linear code tracking
 * 2. Control flow (if/else branches)
 * 3. Loop analysis
 * 4. Bindings from 1.4 (`IProgram.bindValue`, #2004)
 * 5. Function parameters (always initialized)
 * 7. Per-field struct tracking
 */

import LengthProperty from "../../utils/LengthProperty";
import ProgramExpressions from "../../utils/ProgramExpressions";
import type ISourceSpan from "../../types/ISourceSpan";
import IInitializationError from "./types/IInitializationError";
import IDeclarationInfo from "./types/IDeclarationInfo";
import ESourceLanguage from "../../utils/types/ESourceLanguage";
import ExpressionShape from "../../utils/ExpressionShape";
import StatementChildren from "../../utils/StatementChildren";
import StatementNodes from "../../utils/StatementNodes";
import DeclarationParts from "../../utils/DeclarationParts";
import type IAssignmentSyntax from "../../types/syntax/IAssignmentSyntax";
import type IFunctionDeclarationSyntax from "../../types/syntax/IFunctionDeclarationSyntax";
import type IVariableDeclarationSyntax from "../../types/syntax/IVariableDeclarationSyntax";
import type TPostfixOpSyntax from "../../types/syntax/TPostfixOpSyntax";
import type TSyntaxPart from "../../types/syntax/TSyntaxPart";
import type TTypeSyntax from "../../types/syntax/TTypeSyntax";
import type TExpression from "../../types/syntax/TExpression";
import DeclaredMember from "../../utils/DeclaredMember";
import OperandTyper from "../../utils/OperandTyper";
import TypeResolver from "../../utils/TypeResolver";
import WrittenFields from "../../utils/WrittenFields";
import BindingSite from "../../utils/BindingSite";
import AdrProvenance from "../../instrumentation/AdrProvenance";
import type IWrittenField from "../../types/IWrittenField";
import type IVariableSymbol from "../../types/symbols/IVariableSymbol";
import invariant from "../../utils/invariant";
import type ISourcePosition from "../../utils/types/ISourcePosition";
import type ILocalDeclaration from "../../types/ILocalDeclaration";
import type TChainRoot from "../../types/TChainRoot";
import type IProgramSyntax from "../../types/syntax/IProgramSyntax";
import type TDeclarationSyntax from "../../types/syntax/TDeclarationSyntax";
import type TMemberDeclaration from "../../types/syntax/TMemberDeclaration";
import type TStatement from "../../types/syntax/TStatement";
import type IAnalysisContext from "./types/IAnalysisContext";

/**
 * #2004: what initialization state is kept for -- the declaration 1.4 binds a
 * spelling to: a function-local declaration itself, or a file-scope variable
 * or scope member by its C name
 */
type TInitKey = ILocalDeclaration | string;

/** ADR-044's rule table for a bounded place read before it is written */
const BOUNDED_DEFINE_BEFORE_USE = "bounded-define-before-use";

/**
 * Tracks the initialization state of a variable
 */
interface IVariableState {
  /** Where the variable was declared */
  declaration: IDeclarationInfo;
  /** Whether the variable has been initialized */
  initialized: boolean;
  /** Type of the variable (for struct field tracking) */
  typeName: string | null;
  /** For structs: which fields have been initialized */
  initializedFields: Set<string>;
  /** Is this a struct type? */
  isStruct: boolean;
  /** Is this a string type? (string<N> or string) */
  isStringType: boolean;
  /**
   * ADR-044 (#2602): the bounded parts not yet written, by path -- `""` for
   * a bounded variable itself, `width` or `first.width` for a field. A read
   * that reaches one is E0381, whatever ADR-015 gave the storage. Null for
   * a variable with no bounded part.
   */
  undefinedBounded: Set<string> | null;
}

/**
 * Walks 1.2's syntax, not the parse tree (#1991), in source order. A
 * declaration or assignment is recorded before its own parts are read, and
 * each `if`, `while` and `for` saves the state before it and decides after it
 * which of its body's assignments to keep.
 */
class InitializationWalk {
  private readonly analyzer: InitializationAnalyzer;

  /** Inside a call's arguments, reads are not checked: a call may initialize them */
  private inFunctionCallArgs: number = 0;

  constructor(analyzer: InitializationAnalyzer) {
    this.analyzer = analyzer;
  }

  declaration(declaration: TMemberDeclaration): void {
    // ADR-044 (#2602): nothing shows another function ran first, so a
    // file-level bounded place starts each function, and each initializer
    // of a global or scope variable, as it was declared
    this.analyzer.enterDeclaration();
    switch (declaration.kind) {
      case "function":
        this.function(declaration);
        return;
      default:
        for (const part of DeclarationParts.of(declaration)) {
          this.part(part);
        }
    }
  }

  private function(fn: IFunctionDeclarationSyntax): void {
    for (const part of DeclarationParts.signature(fn)) this.part(part);
    this.statements(fn.body.statements);
  }

  private statements(statements: readonly TStatement[]): void {
    for (const statement of statements) {
      this.statement(statement);
    }
  }

  private statement(statement: TStatement): void {
    switch (statement.kind) {
      case "variableDeclaration":
        this.declare(statement);
        this.variableParts(statement);
        return;
      case "assignment":
        this.assignment(statement);
        return;
      case "if": {
        const stateBefore = this.analyzer.cloneScopeState();
        this.expression(statement.condition);
        this.statement(statement.whenTrue);
        if (statement.whenFalse === null) {
          // No else: the branch may not run, so its assignments don't count
          this.analyzer.restoreFromState(stateBefore);
        } else {
          // Optimistic, and unsound (#2059): what EITHER arm assigned is kept,
          // so a variable assigned in one arm only reads as initialized. A
          // precise analysis would keep what both arms assigned.
          // ADR-044 (#2602) is that precise analysis for a bounded part.
          const afterTrue = this.analyzer.cloneScopeState();
          this.analyzer.restoreBounded(stateBefore);
          this.statement(statement.whenFalse);
          this.analyzer.keepBoundedUndefinedIn([afterTrue]);
        }
        return;
      }
      case "switch":
        this.switchStatement(statement);
        return;
      case "while": {
        const stateBeforeLoop = this.analyzer.cloneScopeState();
        this.expression(statement.condition);
        this.statement(statement.body);
        // The body may not run at all
        this.analyzer.restoreFromState(stateBeforeLoop);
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

  /**
   * Each case runs from the state before the switch. What any case assigns
   * is kept, as before (#2059); a bounded part is written after the switch
   * only where every case writes it, and a default covers what no case
   * matches (ADR-044, #2602)
   */
  private switchStatement(
    statement: Extract<TStatement, { kind: "switch" }>,
  ): void {
    for (const part of DeclarationParts.statement(statement)) this.part(part);
    const before = this.analyzer.cloneScopeState();
    const bodies = [
      ...statement.cases.map((c) => c.body),
      ...(statement.defaultCase === null ? [] : [statement.defaultCase.body]),
    ];
    const ends: Map<TInitKey, IVariableState>[] = [];
    for (const body of bodies) {
      this.analyzer.restoreBounded(before);
      this.statements(body.statements);
      ends.push(this.analyzer.cloneScopeState());
    }
    if (statement.defaultCase === null) ends.push(before);
    this.analyzer.keepBoundedUndefinedIn(ends);
  }

  private forStatement(loop: Extract<TStatement, { kind: "for" }>): void {
    // The init runs once, before the condition, whether or not the body does:
    // what it assigns is assigned after the loop (#2034). A declared init's
    // variable is the loop's own, so only what it reads is checked
    if (loop.init?.kind === "variableDeclaration") {
      this.variableParts(loop.init);
    } else if (loop.init) {
      this.assignment(loop.init);
    }
    const stateBeforeLoop = this.analyzer.cloneScopeState();
    if (loop.condition) {
      this.expression(loop.condition);
    }
    this.statement(loop.body);
    // The update runs after the body, and only when the body did (#1726)
    if (loop.update) {
      this.assignment(loop.update);
    }
    // A loop that certainly runs keeps what its body assigned
    if (InitializationWalk.isDeterministicForLoop(loop)) {
      this.analyzer.mergeInitializationState(stateBeforeLoop);
    } else {
      this.analyzer.restoreFromState(stateBeforeLoop);
    }
  }

  /** `for (i <- 0; i < N; ...)` with a literal N > 0: the body runs at least once */
  private static isDeterministicForLoop(
    loop: Extract<TStatement, { kind: "for" }>,
  ): boolean {
    const init = loop.init;
    const condition = loop.condition;
    if (!init || !condition) return false;
    // `i +<- 0` adds zero: only a plain `<-` sets the counter to zero
    if (init.kind === "assignment" && init.operator !== "<-") return false;
    const start = init.kind === "assignment" ? init.value : init.initializer;
    if (!InitializationWalk.isLiteral(start, /^0$/)) return false;
    if (
      condition.kind !== "binary" ||
      condition.operators.length !== 1 ||
      condition.operators[0] !== "<"
    ) {
      return false;
    }
    const left = condition.operands[0];
    const bound = condition.operands[1];
    // The condition tests the variable the init set to zero
    const counter =
      init.kind === "variableDeclaration"
        ? init.name
        : init.target.kind === "identifier"
          ? init.target.name
          : null;
    return (
      left.kind === "identifier" &&
      left.name === counter &&
      InitializationWalk.isLiteral(bound, /^\d+$/) &&
      Number.parseInt(bound.written, 10) > 0
    );
  }

  private static isLiteral(
    expression: TExpression | null,
    text: RegExp,
  ): boolean {
    return expression?.kind === "literal" && text.test(expression.text);
  }

  // ========================================================================
  // Declarations and assignments
  // ========================================================================

  /** A local; globals and scope members are declared before the walk */
  private declare(
    statement: Extract<TStatement, { kind: "variableDeclaration" }>,
  ): void {
    const key = this.analyzer.framedDeclaration(statement.nameSpan);
    invariant(
      key !== null,
      `1.4 frames every declaration in a function body ('${statement.name}')`,
    );
    this.analyzer.declareVariable(
      key,
      {
        name: statement.name,
        line: statement.span.line,
        column: statement.span.column,
      },
      statement.initializer !== null,
      InitializationAnalyzer.userTypeName(statement.type),
      statement.type.kind === "string",
    );
    this.analyzer.declareBounded(key, statement);
  }

  /** What a declaration reads: its type, dimensions and initializer, as `DeclarationParts` lists them */
  private variableParts(
    declaration: Extract<TStatement, { kind: "variableDeclaration" }>,
  ): void {
    for (const part of DeclarationParts.statement(declaration)) this.part(part);
  }

  /** The target's read (`reads`) or its write */
  private targetAccess(assignment: IAssignmentSyntax, reads: boolean): void {
    const head = ExpressionShape.headOf(assignment.target);
    if (!head.identifier) return;
    const name = head.identifier.name;
    const key = this.analyzer.bindingKey(
      head.root,
      name,
      assignment.target.span,
    );
    if (key === null) return;
    const rest = head.ops.slice(head.opsConsumed);
    const fieldName = InitializationWalk.fieldOf(rest);
    if (reads) {
      this.analyzer.checkAccess(key, name, assignment.span, rest);
    } else {
      this.analyzer.recordAssignment(key, fieldName);
      this.analyzer.recordBoundedWrite(key, rest, assignment.value);
    }
  }

  /**
   * An assignment reads its value before it writes its target (#2035); a
   * compound one (`+<-`) reads its target first, before a call in its value
   * can count the target as written
   */
  private assignment(assignment: IAssignmentSyntax): void {
    if (assignment.operator !== "<-") this.targetAccess(assignment, true);
    this.assignmentParts(assignment);
    this.targetAccess(assignment, false);
  }

  /** `s.field <- v` assigns that field; through a subscript, the whole variable */
  private static fieldOf(ops: readonly TPostfixOpSyntax[]): string | undefined {
    const first = ops[0];
    if (first?.kind !== "member") return undefined;
    return ops.every((op) => op.kind === "member") ? first.name : undefined;
  }

  /** What an assignment reads: its target's subscripts, then its value */
  private assignmentParts(assignment: IAssignmentSyntax): void {
    const head = ExpressionShape.headOf(assignment.target);
    this.ops(head.ops.slice(head.opsConsumed));
    this.expression(assignment.value);
  }

  // ========================================================================
  // Reads
  // ========================================================================

  private part(part: TSyntaxPart): void {
    for (const expr of ProgramExpressions.inPart(part)) this.expression(expr);
  }

  private expression(expr: TExpression): void {
    if (expr.kind === "identifier") {
      this.read(expr.name, expr.span, []);
      return;
    }
    if (expr.kind === "postfix") {
      if (expr.primary.kind === "identifier") {
        this.read(expr.primary.name, expr.primary.span, expr.ops);
      } else {
        this.expression(expr.primary);
      }
      this.ops(expr.ops);
      return;
    }
    for (const read of ProgramExpressions.readsIn(expr)) this.expression(read);
  }

  private ops(ops: readonly TPostfixOpSyntax[]): void {
    for (const op of ops) {
      if (op.kind === "subscript") {
        for (const index of [op.start, op.length]) {
          this.expression(index);
        }
      } else if (op.kind === "call") {
        this.callArguments(op.arguments);
      }
    }
  }

  /**
   * A bare variable passed to a call counts as initialized after it (#2028),
   * and its reads are not checked -- except a bounded part's (ADR-044,
   * #2602): a callee reads what it is passed, by value or by address
   */
  private callArguments(args: readonly TExpression[]): void {
    this.inFunctionCallArgs++;
    for (const arg of args) {
      this.expression(arg);
    }
    this.inFunctionCallArgs--;
    for (const arg of args) {
      if (arg.kind !== "identifier") continue;
      const key = this.analyzer.bindingKey(null, arg.name, arg.span);
      if (key !== null) {
        this.analyzer.recordAssignment(key);
      }
    }
  }

  /** A read of `name`, followed by `ops`: the whole variable, or its first field */
  private read(
    name: string,
    at: ISourceSpan,
    ops: readonly TPostfixOpSyntax[],
  ): void {
    const key = this.analyzer.bindingKey(null, name, at);
    if (key === null) return;
    if (ops.length > 0 && this.isCompileTimeLength(key, ops)) return;
    if (this.inFunctionCallArgs > 0) {
      this.analyzer.checkBoundedAccess(key, name, at, ops);
    } else {
      this.analyzer.checkAccess(key, name, at, ops);
    }
  }

  /**
   * `arr.length` or `arr[i].length` is a compile-time size, not a read; so is
   * ADR-058's length property of anything, `cfg.a.type_byte_length` (#1867): it
   * reads the declared shape, never the value
   */
  private isCompileTimeLength(
    key: TInitKey,
    ops: readonly TPostfixOpSyntax[],
  ): boolean {
    const last = ops.at(-1)!;
    if (last.kind !== "member") return false;
    if (LengthProperty.isLength(last.name)) return true;
    if (this.analyzer.lookupVariableState(key)?.isStringType) return false;
    if (last.name !== "length") return false;
    return ops.length === 1 || ops[0].kind === "subscript";
  }
}

/**
 * Analyzes cnx AST for use-before-initialization errors
 */
class InitializationAnalyzer {
  /** #1456: handed in rather than read off shared state. */
  constructor(private readonly context: IAnalysisContext) {}

  private errors: IInitializationError[] = [];

  private states = new Map<TInitKey, IVariableState>();

  /** ADR-044 (#2602): each tracked variable's bounded parts, by path */
  private boundedPartsByKey = new Map<TInitKey, readonly string[]>();

  /** ADR-044 (#2602): each file-level bounded place's undefined parts as declared */
  private fileLevelBounded = new Map<TInitKey, ReadonlySet<string>>();

  /**
   * cnx struct fields from current file (collected at analysis time).
   * External struct fields from C/C++ headers are accessed via CodeGenState.
   */
  private cnxStructFields: Map<string, Set<string>> = new Map();

  /**
   * Get struct fields for a given struct type.
   * Checks cnx structs first, then falls back to CodeGenState for external structs.
   */
  private getStructFields(structName: string): ReadonlySet<string> | undefined {
    // Check cnx structs from current file first
    const cnxFields = this.cnxStructFields.get(structName);
    if (cnxFields) {
      return cnxFields;
    }

    // Check external structs from CodeGenState
    return this.context.program.externalStructFields().get(structName);
  }

  /**
   * Check if a type name is a known struct.
   */
  private isKnownStruct(typeName: string): boolean {
    return this.getStructFields(typeName) !== undefined;
  }

  /**
   * Issue #503: Check if a type name is a C++ class/struct
   * C++ classes with default constructors are automatically initialized.
   *
   * @param typeName The type name to check
   * @returns true if the type is from C++ (has constructor-based init)
   */
  private isCppClass(typeName: string): boolean {
    const symbols = this.context.symbolTable.getOverloads(typeName);
    for (const sym of symbols) {
      if (sym.sourceLanguage === ESourceLanguage.Cpp) {
        // C++ classes and structs have default constructors
        if (sym.kind === "struct" || sym.kind === "class") {
          return true;
        }
      }
    }

    return false;
  }

  /** Analyze 1.2's syntax for reads before initialization (E0381) */
  public analyze(program: IProgramSyntax): IInitializationError[] {
    this.errors = [];
    this.states = new Map();
    this.boundedPartsByKey = new Map();
    this.fileLevelBounded = new Map();
    this.cnxStructFields = new Map();
    this.collectStructDefinitions(program);
    this.createGlobalScope(program);
    const walk = new InitializationWalk(this);
    for (const member of program.members) {
      walk.declaration(member.declaration);
    }
    return this.errors;
  }

  /** The name of a plain user type (`Point`), the only kind tracked by field */
  public static userTypeName(type: TTypeSyntax): string | null {
    return type.kind === "user" ? type.name : null;
  }

  /**
   * Globals count as initialized (C zero-initializes them). A scope member
   * does when it has an initializer or a function in its own scope block
   * assigns it (#2353: that rule ignores call order and reopened blocks).
   */
  private createGlobalScope(program: IProgramSyntax): void {
    for (const { declaration } of program.declarations) {
      if (declaration.kind === "scope") {
        this._declareScopeBlock(declaration);
      } else if (declaration.kind === "variableDeclaration") {
        this._declareMember(
          declaration,
          this._declaredCName("", declaration.name),
          true,
        );
      }
    }
  }

  /** The C name 3-Declare gave the variable `name` in `scopePath` (#2116) */
  private _declaredCName(scopePath: string, name: string): string {
    return DeclaredMember.cNameOf(this.context.program, scopePath, name);
  }

  /** One scope block's variables, initialized when the block assigns them */
  private _declareScopeBlock(
    block: Extract<TDeclarationSyntax, { kind: "scope" }>,
  ): void {
    const scopePath = this.context.program.scopePathOf(block.name);
    const assigned = this._assignedMembers(block);
    for (const { declaration } of block.members) {
      if (declaration.kind !== "variableDeclaration") continue;
      const fullName = this._declaredCName(scopePath, declaration.name);
      this._declareMember(
        declaration,
        fullName,
        declaration.initializer !== null || assigned.has(fullName),
      );
    }
  }

  private _declareMember(
    declaration: IVariableDeclarationSyntax,
    fullName: string,
    initialized: boolean,
  ): void {
    this.declareVariable(
      fullName,
      {
        name: declaration.name,
        line: declaration.span.line,
        column: declaration.span.column,
      },
      initialized,
      InitializationAnalyzer.userTypeName(declaration.type),
    );
    this.declareFileLevelBounded(fullName, declaration);
  }

  /**
   * ADR-044 (#2602): a file-level bounded place, which each function starts
   * as declared (`enterFunction`): the zero ADR-015 gives a global or scope
   * variable does not define it, and a write in another function does not
   * either
   */
  private declareFileLevelBounded(
    fullName: string,
    declaration: IVariableDeclarationSyntax,
  ): void {
    const parts = this.boundedPartsOfDeclaration(declaration);
    if (parts.length === 0) return;
    this.boundedPartsByKey.set(fullName, parts);
    this.declareBounded(fullName, declaration);
    const state = this.states.get(fullName)!;
    this.fileLevelBounded.set(fullName, new Set(state.undefinedBounded));
  }

  /**
   * The members a scope block's functions assign.
   * Issue #1019: A member assigned in ANY function is considered initialized
   * for reads in other functions within the same block.
   */
  private _assignedMembers(
    block: Extract<TDeclarationSyntax, { kind: "scope" }>,
  ): Set<TInitKey> {
    const assigned = new Set<TInitKey>();
    for (const { declaration } of block.members) {
      for (const { target } of StatementNodes.assignments(declaration)) {
        const head = ExpressionShape.headOf(target);
        if (!head.identifier) continue;
        // #2004: what 1.4 binds the target to -- a local, parameter or `for`
        // variable of the name, or `global.x`, is not this scope's member
        const key = this.bindingKey(
          head.root,
          head.identifier.name,
          target.span,
        );
        if (key !== null) assigned.add(key);
      }
    }
    return assigned;
  }

  /** The fields of each struct the file declares at file level */
  private collectStructDefinitions(program: IProgramSyntax): void {
    for (const member of program.declarations) {
      const declaration = member.declaration;
      if (declaration.kind !== "struct") continue;
      this.cnxStructFields.set(
        declaration.name,
        new Set(declaration.fields.map((field) => field.name)),
      );
    }
  }

  /** The declaration 1.4 framed for a declaring identifier, by its span */
  public framedDeclaration(identifier: {
    line: number;
    column: number;
  }): ILocalDeclaration | null {
    const frame = this.context.program.lexicalFrameAt(
      this.context.sourceFile,
      identifier,
    );
    return (
      frame.declarations.find(
        (d) =>
          d.span.line === identifier.line &&
          d.span.column === identifier.column,
      ) ?? null
    );
  }

  /**
   * What `IProgram.bindValue` binds a spelling to at a position, as a state
   * key; null for a name with no state here (a function, a scope, a header's)
   */
  public bindingKey(
    root: TChainRoot,
    name: string,
    at: ISourcePosition,
  ): TInitKey | null {
    const binding = this.context.program.bindValue(
      this.context.sourceFile,
      root,
      name,
      at,
    );
    if (binding?.kind === "local") return binding.declaration;
    if (binding?.kind !== "variable") return null;
    const key = binding.symbol.fullyQualifiedCName;
    if (!this.states.has(key)) this.declareIncluded(key, binding.symbol);
    return key;
  }

  /**
   * ADR-044 (#2602): a variable another file declares, which this file sees
   * through an include. ADR-015 initializes its storage, as this file's own
   * globals; a bounded part 1.3 recorded no initializer for is undefined at
   * the start of every function here, as one of this file's would be
   */
  private declareIncluded(key: TInitKey, symbol: IVariableSymbol): void {
    const parts =
      symbol.overflowBounds === null
        ? this.boundedPartsOfType(
            TypeResolver.getTypeName(symbol.type),
            symbol.arrayDimensions?.length ?? 0,
          )
        : [""];
    if (parts.length === 0) return;
    this.declareVariable(
      key,
      {
        name: symbol.name,
        line: symbol.span.line,
        column: symbol.span.column,
      },
      true,
      null,
    );
    this.boundedPartsByKey.set(key, parts);
    const declared = InitializationAnalyzer.leftOutOf(
      parts,
      symbol.initialValue !== undefined,
      symbol.initializerFields ?? null,
    );
    this.fileLevelBounded.set(key, new Set(declared));
    this.states.get(key)!.undefinedBounded = new Set(declared);
  }

  // ========================================================================
  // Variable Tracking
  // ========================================================================

  /**
   * Start tracking a declaration. A parameter or `for` variable is never
   * tracked: its caller or its header initializes it, and an untracked key
   * reads as initialized.
   */
  public declareVariable(
    key: TInitKey,
    declaration: IDeclarationInfo,
    hasInitializer: boolean,
    typeName: string | null,
    isStringType: boolean = false,
  ): void {
    const isStruct = typeName !== null && this.isKnownStruct(typeName);
    const fields = isStruct
      ? this.getStructFields(typeName)!
      : new Set<string>();

    // Issue #503: C++ classes with default constructors are automatically initialized
    const isCppClassType = typeName !== null && this.isCppClass(typeName);
    const isInitialized = hasInitializer || isCppClassType;

    this.states.set(key, {
      declaration,
      initialized: isInitialized,
      typeName,
      isStruct,
      isStringType,
      // If initialized with full struct initializer or C++ class, all fields are initialized
      initializedFields: isInitialized ? new Set(fields) : new Set(),
      undefinedBounded: null,
    });
  }

  // ========================================================================
  // ADR-044 (#2602): bounded places are defined before they are read
  // ========================================================================

  /**
   * A bounded place is defined by an initializer or by a write, whatever
   * ADR-015 gives its storage: `declaration`'s bounded parts its
   * initializer does not write start undefined
   */
  public declareBounded(
    key: TInitKey,
    declaration: IVariableDeclarationSyntax,
  ): void {
    const parts = this.boundedPartsOfDeclaration(declaration);
    const state = this.states.get(key);
    if (parts.length === 0 || state === undefined) return;
    this.boundedPartsByKey.set(key, parts);
    state.undefinedBounded = new Set(
      InitializationAnalyzer.leftUndefined(parts, declaration.initializer),
    );
  }

  /** Each file-level bounded place, as declared, at the start of a declaration */
  public enterDeclaration(): void {
    for (const [key, entry] of this.fileLevelBounded) {
      const state = this.states.get(key);
      if (state !== undefined) state.undefinedBounded = new Set(entry);
    }
  }

  /**
   * A read of `name` followed by `ops`: the whole variable, or the field its
   * first member names, then ADR-044's bounded parts it reaches. One error
   * at most: a bounded part already reported as uninitialized is not
   * reported twice.
   */
  public checkAccess(
    key: TInitKey,
    name: string,
    span: ISourceSpan,
    ops: readonly TPostfixOpSyntax[],
  ): void {
    const first = ops[0];
    const before = this.errors.length;
    this.checkRead(
      key,
      name,
      span,
      first?.kind === "member" ? first.name : undefined,
    );
    if (this.errors.length > before) return;
    this.checkBoundedAccess(key, name, span, ops);
  }

  /**
   * ADR-044 (#2602): E0381 for a read that reaches a bounded part not yet
   * written, wherever ADR-015's rules would accept the read
   */
  public checkBoundedAccess(
    key: TInitKey,
    name: string,
    span: ISourceSpan,
    ops: readonly TPostfixOpSyntax[],
  ): void {
    const undefinedPart = this.undefinedPartReached(key, ops);
    if (undefinedPart === null) return;
    const state = this.states.get(key)!;
    const part = undefinedPart === "" ? name : `${name}.${undefinedPart}`;
    // A global another file declares is about that file's declaration
    const declaredAt =
      typeof key === "string"
        ? BindingSite.ofCName(key, this.context, "variable")
        : BindingSite.ofSpan(state.declaration, this.context);
    AdrProvenance.record(
      "044",
      span,
      BOUNDED_DEFINE_BEFORE_USE,
      declaredAt ?? "its-position",
    );
    this.errors.push({
      code: "E0381",
      variable: part,
      span,
      declaration: state.declaration,
      declaredAt,
      mayBeUninitialized: false,
      message:
        undefinedPart === "" ||
        InitializationAnalyzer.pathOf(ops) === undefinedPart
          ? `use of bounded '${part}' before it is written`
          : `use of '${InitializationAnalyzer.readText(name, ops)}' reads bounded '${part}' before it is written`,
      helpText: `A bounded place is defined by an initializer or by a write: give '${part}' a value where '${name}' is declared`,
    });
  }

  /** The first undefined bounded part a read of `ops` reaches, or null */
  private undefinedPartReached(
    key: TInitKey,
    ops: readonly TPostfixOpSyntax[],
  ): string | null {
    const undefinedParts = this.states.get(key)?.undefinedBounded;
    if (!undefinedParts) return null;
    const read = InitializationAnalyzer.pathOf(ops);
    for (const part of undefinedParts) {
      if (InitializationAnalyzer.overlaps(read, part)) return part;
    }
    return null;
  }

  /**
   * A write of `value` through `ops`: a whole place or member chain defines
   * the bounded parts under it, except those a struct initializer leaves
   * out; a write through a subscript or a bit range defines none
   */
  public recordBoundedWrite(
    key: TInitKey,
    ops: readonly TPostfixOpSyntax[],
    value: TExpression | null,
  ): void {
    const undefinedParts = this.states.get(key)?.undefinedBounded;
    if (!undefinedParts) return;
    if (ops.some((op) => op.kind !== "member")) return;
    const written = InitializationAnalyzer.pathOf(ops);
    const under = [...undefinedParts].filter((part) =>
      InitializationAnalyzer.contains(written, part),
    );
    for (const part of under) undefinedParts.delete(part);
    const relative = this.boundedPartsUnder(key, written);
    for (const part of InitializationAnalyzer.leftUndefined(relative, value)) {
      undefinedParts.add(InitializationAnalyzer.join(written, part));
    }
  }

  /** The bounded parts of `key`'s type at or under `path`, relative to it */
  private boundedPartsUnder(key: TInitKey, path: string): string[] {
    const all = this.boundedPartsByKey.get(key) ?? [];
    return all
      .filter((part) => InitializationAnalyzer.contains(path, part))
      .map((part) => (path === "" ? part : part.slice(path.length + 1)));
  }

  /** A member chain's path, up to its first subscript or call */
  private static pathOf(ops: readonly TPostfixOpSyntax[]): string {
    const names: string[] = [];
    for (const op of ops) {
      if (op.kind !== "member") break;
      names.push(op.name);
    }
    return names.join(".");
  }

  private static readText(
    name: string,
    ops: readonly TPostfixOpSyntax[],
  ): string {
    const path = InitializationAnalyzer.pathOf(ops);
    return path === "" ? name : `${name}.${path}`;
  }

  /** Whether the place at `outer` holds the place at `inner` */
  private static contains(outer: string, inner: string): boolean {
    return outer === "" || inner === outer || inner.startsWith(`${outer}.`);
  }

  /** Whether reading `read` reads any of `part` */
  private static overlaps(read: string, part: string): boolean {
    return (
      InitializationAnalyzer.contains(read, part) ||
      InitializationAnalyzer.contains(part, read)
    );
  }

  private static join(outer: string, inner: string): string {
    if (outer === "") return inner;
    return inner === "" ? outer : `${outer}.${inner}`;
  }

  /**
   * The parts of `parts` a write of `value` leaves undefined: every one
   * where nothing is written, and those a struct initializer leaves out
   */
  private static leftUndefined(
    parts: readonly string[],
    value: TExpression | null,
  ): string[] {
    return InitializationAnalyzer.leftOutOf(
      parts,
      value !== null,
      WrittenFields.of(value),
    );
  }

  /** `leftUndefined` from what 1.3 recorded of a value: whether there is one, and the fields it lists */
  private static leftOutOf(
    parts: readonly string[],
    written: boolean,
    fields: readonly IWrittenField[] | null,
  ): string[] {
    if (!written) return [...parts];
    return parts.filter((part) => WrittenFields.leavesOut(fields, part));
  }

  /**
   * The bounded parts of a declared variable, by path: `""` for a bounded
   * variable itself, and each bounded field of a struct, at any depth. An
   * array of a struct with one is one part, as its elements are not told
   * apart.
   */
  private boundedPartsOfDeclaration(
    declaration: IVariableDeclarationSyntax,
  ): string[] {
    if (declaration.modifiers.overflowBounds !== null) return [""];
    const type = OperandTyper.typeOfDeclaration(declaration, this.context);
    return this.boundedPartsOfType(
      type?.typeName ?? null,
      type?.dimensions.length ?? 0,
    );
  }

  private boundedPartsOfType(
    typeName: string | null,
    dimensions: number,
  ): string[] {
    if (typeName === null) return [];
    const parts = this.boundedPartsOfStruct(typeName, new Set());
    if (parts.length === 0) return [];
    return dimensions > 0 ? [""] : parts;
  }

  /** A struct's bounded fields, by path, at any depth */
  private boundedPartsOfStruct(
    structName: string,
    visiting: Set<string>,
  ): string[] {
    const struct = this.context.program.symbolByCName(structName);
    if (struct?.kind !== "struct" || visiting.has(structName)) return [];
    visiting.add(structName);
    const parts: string[] = [];
    for (const [fieldName, field] of struct.fields) {
      if (field.overflowBounds !== null) {
        parts.push(fieldName);
        continue;
      }
      const inner = this.boundedPartsOfStruct(
        TypeResolver.getTypeName(field.type),
        visiting,
      );
      if (inner.length === 0) continue;
      if ((field.dimensions?.length ?? 0) > 0) {
        parts.push(fieldName);
      } else {
        parts.push(...inner.map((part) => `${fieldName}.${part}`));
      }
    }
    visiting.delete(structName);
    return parts;
  }

  /**
   * Record that a variable (or field) has been assigned
   */
  public recordAssignment(key: TInitKey, field?: string): void {
    const state = this.states.get(key);
    if (!state) return;
    if (field) {
      this.recordFieldAssignment(state, field);
    } else {
      this.recordWholeAssignment(state);
    }
  }

  /**
   * Handle field-level assignment.
   */
  private recordFieldAssignment(state: IVariableState, field: string): void {
    state.initializedFields.add(field);
    // Check if all fields are now initialized
    if (!state.isStruct || !state.typeName) return;

    const allFields = this.getStructFields(state.typeName);
    if (!allFields) return;

    const allInitialized = [...allFields].every((f) =>
      state.initializedFields.has(f),
    );
    if (allInitialized) {
      state.initialized = true;
    }
  }

  /**
   * Handle whole-variable assignment.
   */
  private recordWholeAssignment(state: IVariableState): void {
    state.initialized = true;
    // Mark all fields as initialized too
    if (!state.isStruct || !state.typeName) return;

    const fields = this.getStructFields(state.typeName);
    if (fields) {
      state.initializedFields = new Set(fields);
    }
  }

  /**
   * Check if a variable (or field) is used before initialization
   * SonarCloud S3776: Refactored to use helper methods.
   */
  public checkRead(
    key: TInitKey,
    name: string,
    span: ISourceSpan,
    field?: string,
  ): void {
    const state = this.states.get(key);

    if (!state) {
      // Variable not found - let undefined variable handling deal with it
      return;
    }

    if (field) {
      this.checkFieldRead(name, span, field, state);
    } else if (!state.initialized) {
      this.addError(name, span, state.declaration, false);
    }
  }

  /**
   * Check field read for uninitialized access.
   * SonarCloud S3776: Extracted from checkRead().
   */
  private checkFieldRead(
    name: string,
    span: ISourceSpan,
    field: string,
    state: IVariableState,
  ): void {
    if (state.isStruct && state.typeName) {
      this.checkStructFieldRead(name, span, field, state);
      return;
    }

    if (state.isStringType) {
      this.checkStringPropertyRead(name, span, field, state);
    }
    // Other types: .field is a compile-time property, no check needed
  }

  /**
   * Check struct field read for initialization.
   */
  private checkStructFieldRead(
    name: string,
    span: ISourceSpan,
    field: string,
    state: IVariableState,
  ): void {
    const structFieldSet = this.getStructFields(state.typeName!);
    if (!structFieldSet?.has(field)) return;

    if (!state.initializedFields.has(field)) {
      this.addError(`${name}.${field}`, span, state.declaration, false);
    }
  }

  /**
   * Check string property read for initialization.
   */
  private checkStringPropertyRead(
    name: string,
    span: ISourceSpan,
    field: string,
    state: IVariableState,
  ): void {
    const runtimeProperties = ["length", "capacity", "size"];
    if (runtimeProperties.includes(field) && !state.initialized) {
      this.addError(name, span, state.declaration, false);
    }
  }

  /**
   * Public method to look up variable state
   * Issue #196 Bug 2: Used by visitor to check if variable is string type
   */
  public lookupVariableState(key: TInitKey): IVariableState | null {
    return this.states.get(key) ?? null;
  }

  // ========================================================================
  // Control Flow
  // ========================================================================

  /**
   * Clone the current scope state for branch analysis
   */
  public cloneScopeState(): Map<TInitKey, IVariableState> {
    return new Map(
      [...this.states].map(([key, state]) => [
        key,
        {
          ...state,
          initializedFields: new Set(state.initializedFields),
          undefinedBounded: InitializationAnalyzer.copyParts(state),
        },
      ]),
    );
  }

  /**
   * Restore initialization state from a saved snapshot
   * Used for control flow analysis to "undo" branch changes
   */
  public restoreFromState(savedState: Map<TInitKey, IVariableState>): void {
    // A file-level place first touched after the snapshot goes back to as declared
    for (const [key, declared] of this.fileLevelBounded) {
      const state = this.states.get(key);
      if (!savedState.has(key) && state !== undefined) {
        state.undefinedBounded = new Set(declared);
      }
    }
    for (const [key, saved] of savedState) {
      this.states.set(key, {
        ...saved,
        initializedFields: new Set(saved.initializedFields),
        undefinedBounded: InitializationAnalyzer.copyParts(saved),
      });
    }
  }

  /**
   * ADR-044 (#2602): a bounded part is written after a branch only where
   * every way through it writes it, so a part one of `others` left
   * undefined stays undefined
   */
  public keepBoundedUndefinedIn(
    others: readonly Map<TInitKey, IVariableState>[],
  ): void {
    for (const [key, state] of this.states) {
      if (state.undefinedBounded === null) continue;
      for (const other of others) {
        for (const part of this.boundedIn(other, key) ?? []) {
          state.undefinedBounded.add(part);
        }
      }
    }
  }

  /** Each bounded part's state as `saved` had it; the rest kept */
  public restoreBounded(saved: Map<TInitKey, IVariableState>): void {
    for (const [key, state] of this.states) {
      const before = this.boundedIn(saved, key);
      if (before !== null && state.undefinedBounded !== null) {
        state.undefinedBounded = new Set(before);
      }
    }
  }

  /**
   * `key`'s undefined bounded parts in `snapshot`. A file-level place a
   * function had not touched when the snapshot was taken is absent from it
   * (`declareIncluded` runs at its first touch), and holds what it was declared with
   */
  private boundedIn(
    snapshot: Map<TInitKey, IVariableState>,
    key: TInitKey,
  ): ReadonlySet<string> | null {
    const state = snapshot.get(key);
    if (state !== undefined) return state.undefinedBounded;
    return this.fileLevelBounded.get(key) ?? null;
  }

  private static copyParts(state: IVariableState): Set<string> | null {
    return state.undefinedBounded === null
      ? null
      : new Set(state.undefinedBounded);
  }

  /**
   * Merge initialization state from a saved snapshot
   * Used for deterministic loops where initialization inside the loop
   * should be preserved (the loop WILL run at least once)
   */
  public mergeInitializationState(
    beforeState: Map<TInitKey, IVariableState>,
  ): void {
    for (const [key, beforeVar] of beforeState) {
      const current = this.states.get(key);
      if (!current) continue;
      for (const field of beforeVar.initializedFields) {
        current.initializedFields.add(field);
      }
    }
  }

  // ========================================================================
  // Error Reporting
  // ========================================================================

  private addError(
    variable: string,
    span: ISourceSpan,
    declaration: IDeclarationInfo,
    mayBeUninitialized: boolean,
  ): void {
    const certainty = mayBeUninitialized ? "possibly " : "";
    this.errors.push({
      code: "E0381",
      variable,
      span,
      declaration,
      mayBeUninitialized,
      message: `use of ${certainty}uninitialized variable '${variable}'`,
    });
  }
}

export default InitializationAnalyzer;
