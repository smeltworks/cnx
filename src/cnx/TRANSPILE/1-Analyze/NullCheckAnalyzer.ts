/**
 * Null Check Analyzer
 * Enforces NULL safety for C library interop (ADR-046)
 *
 * cnx eliminates null bugs by design. This analyzer provides a controlled
 * exception for C interop: Variables storing nullable C pointer returns must
 * use the c_ prefix to indicate they hold C interop values.
 *
 * Rules:
 * - C functions returning nullable pointers require c_ prefix for storage
 * - NULL keyword only valid in equality comparison context (= or !=)
 * - Dynamic allocation functions (malloc, etc.) remain forbidden (ADR-003)
 */

import INullCheckError from "./types/INullCheckError";
import ProgramExpressions from "../../utils/ProgramExpressions";
import type ISourceSpan from "../../types/ISourceSpan";
import DeclarationParts from "../../utils/DeclarationParts";
import ExpressionNodes from "../../utils/ExpressionNodes";
import ExpressionShape from "../../utils/ExpressionShape";
import ExpressionChildren from "../../utils/ExpressionChildren";
import StatementChildren from "../../utils/StatementChildren";
import type IFunctionDeclarationSyntax from "../../types/syntax/IFunctionDeclarationSyntax";
import type IProgramSyntax from "../../types/syntax/IProgramSyntax";
import type TMemberDeclaration from "../../types/syntax/TMemberDeclaration";
import type TExpression from "../../types/syntax/TExpression";
import type IAssignmentSyntax from "../../types/syntax/IAssignmentSyntax";
import type TStatement from "../../types/syntax/TStatement";
import type TSyntaxPart from "../../types/syntax/TSyntaxPart";
import type IAnalysisContext from "./types/IAnalysisContext";
import CCallee from "./helpers/CCallee";
import ArgumentWrite from "./helpers/ArgumentWrite";
import CPointerParameter from "../../utils/CPointerParameter";
import type IChainCall from "./types/IChainCall";
import FunctionReference from "./helpers/FunctionReference";
import OperandTyper from "../../utils/OperandTyper";

/**
 * Metadata for C library functions that can return NULL
 */
interface ICLibraryFunction {
  header: string;
  nullMeaning: string;
  docsUrl: string;
}

/**
 * C library functions that return nullable pointers
 * These require the c_ prefix when stored in variables (ADR-046)
 */
const NULLABLE_C_FUNCTIONS: Map<string, ICLibraryFunction> = new Map([
  // Stream I/O
  [
    "fgets",
    {
      header: "stdio.h",
      nullMeaning: "EOF or error",
      docsUrl: "https://en.cppreference.com/w/c/io/fgets",
    },
  ],
  [
    "fputs",
    {
      header: "stdio.h",
      nullMeaning: "Write error (EOF)",
      docsUrl: "https://en.cppreference.com/w/c/io/fputs",
    },
  ],
  [
    "fgetc",
    {
      header: "stdio.h",
      nullMeaning: "EOF or error",
      docsUrl: "https://en.cppreference.com/w/c/io/fgetc",
    },
  ],
  [
    "fputc",
    {
      header: "stdio.h",
      nullMeaning: "Write error (EOF)",
      docsUrl: "https://en.cppreference.com/w/c/io/fputc",
    },
  ],
  [
    "gets",
    {
      header: "stdio.h",
      nullMeaning: "EOF or error (DEPRECATED)",
      docsUrl: "https://en.cppreference.com/w/c/io/gets",
    },
  ],
  // File handling (now allowed with c_ prefix)
  [
    "fopen",
    {
      header: "stdio.h",
      nullMeaning: "Failed to open file",
      docsUrl: "https://en.cppreference.com/w/c/io/fopen",
    },
  ],
  [
    "freopen",
    {
      header: "stdio.h",
      nullMeaning: "Failed to reopen",
      docsUrl: "https://en.cppreference.com/w/c/io/freopen",
    },
  ],
  [
    "tmpfile",
    {
      header: "stdio.h",
      nullMeaning: "Failed to create temp file",
      docsUrl: "https://en.cppreference.com/w/c/io/tmpfile",
    },
  ],
  // String functions
  [
    "strstr",
    {
      header: "string.h",
      nullMeaning: "Substring not found",
      docsUrl: "https://en.cppreference.com/w/c/string/byte/strstr",
    },
  ],
  [
    "strchr",
    {
      header: "string.h",
      nullMeaning: "Character not found",
      docsUrl: "https://en.cppreference.com/w/c/string/byte/strchr",
    },
  ],
  [
    "strrchr",
    {
      header: "string.h",
      nullMeaning: "Character not found",
      docsUrl: "https://en.cppreference.com/w/c/string/byte/strrchr",
    },
  ],
  [
    "memchr",
    {
      header: "string.h",
      nullMeaning: "Byte not found",
      docsUrl: "https://en.cppreference.com/w/c/string/byte/memchr",
    },
  ],
  // Environment
  [
    "getenv",
    {
      header: "stdlib.h",
      nullMeaning: "Variable not found",
      docsUrl: "https://en.cppreference.com/w/c/program/getenv",
    },
  ],
]);

// ============================================================================
// Flow Analysis Data Structures (E0908)
// ============================================================================

/**
 * State of a nullable variable with respect to NULL checking
 */
enum NullCheckState {
  /** Variable has not been checked for NULL */
  Unchecked = "unchecked",
  /** Variable has been verified as not NULL */
  CheckedNotNull = "checked_not_null",
}

/**
 * Tracks the NULL check state of a single nullable variable
 */
interface INullableVariableState {
  /** Variable name (with c_ prefix) */
  name: string;
  /** Line where the variable was declared */
  declarationLine: number;
  /** Type name (e.g., FILE, cstring) */
  typeName: string;
  /** Current NULL check state */
  state: NullCheckState;
  /**
   * #2559: for a C function pointer tracked as written (`h_ops[i]`), the
   * declarations the names it reads bind to (`i#3`, `h_ops#global`); an
   * assignment to any of them ends its check. Null for a `c_` variable.
   */
  reads: readonly string[] | null;
}

/**
 * A scope for tracking nullable variable states.
 * Scopes form a stack: function body -> if body -> nested if body, etc.
 */
interface INullCheckScope {
  /** Map of variable name to state within this scope */
  variables: Map<string, INullableVariableState>;
  /** #2559: every name declared in this scope, nullable or not, and its binding */
  declared: Map<string, number>;
  /** Parent scope (null for function-level scope) */
  parent: INullCheckScope | null;
  /** If this scope is from an if-statement, tracks if it's a guard clause */
  isGuardClause: boolean;
  /** Variable being checked in the if condition (for guard clause detection) */
  guardVariable: string | null;
  /** Whether the condition was == NULL (true) or != NULL (false) */
  isNullEqualityCheck: boolean;
}

/** A bare `c_` name, the only thing a NULL check or E0908 tracks */
const NULLABLE_NAME = /^c_[a-zA-Z_]\w*$/;

/** What an `if` or `while` condition says about one `c_` variable */
interface INullCheckCondition {
  varName: string;
  /** `c_var != NULL`; false for `c_var = NULL` */
  isNotNull: boolean;
}

/**
 * Walks 1.2's syntax, not the parse tree (#1991), in source order: each
 * statement's own check runs before its parts are read, and each part's
 * checks see the comparison or declaration that holds it.
 */
class NullCheckWalk {
  private readonly analyzer: NullCheckAnalyzer;

  private readonly context: IAnalysisContext;

  /** Whether we're currently inside an equality comparison (= or !=) */
  private inEqualityComparison = false;

  /** The bare names compared in the current equality comparison */
  private equalityComparisonOperands: Extract<
    TExpression,
    { kind: "identifier" }
  >[] = [];

  /** #2569: the `c_` variables declared at file scope, unchecked in each function */
  private readonly fileScopeNullable: {
    name: string;
    typeName: string;
    line: number;
    /** The scope declaring it, or null for a global */
    scope: string | null;
  }[] = [];

  /** The scope of the declaration being walked, or null at file level */
  private memberScope: string | null = null;

  /** The function being walked, where a bare name is bound */
  private functionAt: ISourceSpan | null = null;

  /** The scope of the function being walked, where a C function pointer is tracked */
  private functionScope: INullCheckScope | null = null;

  /** Whether we're currently inside a declaration or assignment that stores a nullable call */
  private inVariableDeclarationWithNullable = false;

  /** The places a check on ended while `collectingWrites` walks, or null */
  private writes: Set<INullableVariableState> | null = null;

  /**
   * #2559 review: for each operand of an `&&` or `||`, the places the operands
   * after it ended a check on, so what it proves does not outlive them:
   * `h_arr[i] != C_NULL && bump(i)` proves nothing about `h_arr[i]`
   */
  private readonly writtenAfter = new WeakMap<
    TExpression,
    ReadonlySet<INullableVariableState>
  >();

  /** Current scope for tracking nullable variable states (E0908) */
  private currentScope: INullCheckScope | null = null;

  /** #2559: the id the last declaration's binding took */
  private lastBinding = 0;

  constructor(analyzer: NullCheckAnalyzer, context: IAnalysisContext) {
    this.analyzer = analyzer;
    this.context = context;
  }

  // ========================================================================
  // Scope Management (E0908)
  // ========================================================================

  private pushScope(): INullCheckScope {
    this.currentScope = {
      variables: new Map(),
      declared: new Map(),
      parent: this.currentScope,
      isGuardClause: false,
      guardVariable: null,
      isNullEqualityCheck: false,
    };
    return this.currentScope;
  }

  private popScope(): void {
    if (this.currentScope) {
      this.currentScope = this.currentScope.parent;
    }
  }

  private lookupVariable(name: string): INullableVariableState | null {
    let scope = this.currentScope;
    while (scope) {
      const state = scope.variables.get(name);
      if (state) return state;
      scope = scope.parent;
    }
    return null;
  }

  /** Update a variable's state in the scope where it's defined */
  private updateVariableState(name: string, newState: NullCheckState): void {
    const state = this.lookupVariable(name);
    if (state) {
      state.state = newState;
    }
  }

  private registerNullableVariable(
    name: string,
    typeName: string,
    line: number,
  ): void {
    if (!this.currentScope) {
      this.fileScopeNullable.push({
        name,
        typeName,
        line,
        scope: this.memberScope,
      });
      return;
    }
    this.currentScope.variables.set(name, {
      name,
      declarationLine: line,
      typeName,
      state: NullCheckState.Unchecked,
      reads: null,
    });
  }

  /**
   * The name a NULL check and E0908 track `expr` by, or null: a bare `c_`
   * name, or a C function pointer as written (#2559), tracked from its first
   * mention in the function, unchecked until then
   */
  private trackedPlace(expr: TExpression): string | null {
    if (expr.kind === "parenthesized")
      return this.trackedPlace(expr.expression);
    if (
      expr.kind === "identifier" &&
      NULLABLE_NAME.test(expr.name) &&
      this.lookupVariable(expr.name) !== null
    ) {
      return expr.name;
    }
    const global = this.globalName(expr);
    if (global !== null) return this.trackGlobal(global, expr.span.line);
    if (
      expr.kind === "identifier" &&
      this.lookupVariable(expr.name)?.reads?.[0] === this.bindingOf(expr.name)
    ) {
      return expr.name;
    }
    if (
      (expr.kind === "identifier" || expr.kind === "postfix") &&
      CCallee.isFunctionPointer(expr, this.context)
    ) {
      return this.trackFromHere(expr, "C function pointer");
    }
    // #2569: a `c_` global another file declares
    if (
      expr.kind === "identifier" &&
      this.bindingOf(expr.name) === `${expr.name}#global` &&
      this.isGlobalVariable(expr.name)
    ) {
      this.trackGlobal(expr.name, expr.span.line);
      return expr.name;
    }
    return expr.kind === "identifier" && NULLABLE_NAME.test(expr.name)
      ? expr.name
      : null;
  }

  /** `global.c_x`: the `c_` global variable a shadowing local does not hide */
  private globalName(expr: TExpression): string | null {
    if (expr.kind !== "postfix" || expr.ops.length !== 1) return null;
    const head = ExpressionShape.headOf(expr);
    const name = head.identifier?.name;
    return head.root === "global" &&
      name !== undefined &&
      (this.functionScope?.variables.has(`global.${name}`) === true ||
        this.isGlobalVariable(name))
      ? name
      : null;
  }

  /**
   * A `c_` variable some file declares, not a function of that name; from a
   * C header, only a pointer one: `c_u` declared `uint32_t` cannot be NULL
   */
  private isGlobalVariable(name: string): boolean {
    if (!NULLABLE_NAME.test(name)) return false;
    if (this.context.program.symbolByCName(name)?.kind === "variable") {
      return true;
    }
    const symbol = this.context.symbolTable.getCSymbol(name);
    return (
      symbol?.kind === "variable" &&
      (symbol.arrayDimensions?.length ?? 0) === 0 &&
      (NullCheckAnalyzer.isNullableCType(symbol.type) ||
        this.context.symbolTable.isCPointerType(symbol.type))
    );
  }

  /**
   * #2569: track the `c_` global `name` in the function's scope, under
   * `global.c_x` and, unless a parameter or local takes it, `c_x`: both name
   * the one pointer, so a check through either holds for both
   */
  private trackGlobal(name: string, line: number, typeName = ""): string {
    const scope = this.functionScope;
    const key = `global.${name}`;
    if (scope === null) return key;
    const state = scope.variables.get(key) ?? {
      name,
      declarationLine: line,
      typeName,
      state: NullCheckState.Unchecked,
      // `c_x <- f` or `global.c_x <- f` ends a check through either name
      reads: [`${name}#global`],
    };
    scope.variables.set(key, state);
    if (
      !scope.variables.has(name) &&
      this.bindingOf(name) === `${name}#global`
    ) {
      scope.variables.set(name, state);
    }
    return key;
  }

  /**
   * The declaration `name` names here, as `name#id` for a local, `name#this`
   * for the scope's member (ADR-057) and `name#global` for anything else
   */
  private bindingOf(name: string): string {
    const id = NullCheckWalk.declaringScope(
      this.currentScope,
      name,
    )?.declared.get(name);
    if (id !== undefined) return `${name}#${id}`;
    const binding =
      this.functionAt === null
        ? null
        : this.context.program.bindValue(
            this.context.sourceFile,
            null,
            name,
            this.functionAt,
          );
    return binding?.kind === "variable" && binding.symbol.scopePath !== ""
      ? `${name}#this`
      : `${name}#global`;
  }

  /** The scope `name` is declared in, seen from `from`; null for a global */
  private static declaringScope(
    from: INullCheckScope | null,
    name: string,
  ): INullCheckScope | null {
    for (let scope = from; scope; scope = scope.parent) {
      if (scope.declared.has(name)) return scope;
    }
    return null;
  }

  /**
   * Track the place `expr` names from here, unchecked, if it is not yet,
   * keyed by its syntax with each name it reads replaced by the declaration
   * that name binds to (#2559 review): `this.cb` and a bare `cb` ADR-057 binds
   * to it are one place, and so are `h_arr[i]` and `h_arr[ i ]`; `h_arr[i]`
   * under an inner `i` is another
   */
  private trackFromHere(expr: TExpression, typeName: string): string {
    const reads: string[] = [];
    const key = `${this.placeOf(expr, reads)}|`;
    const scope = this.functionScope;
    if (scope !== null && !scope.variables.has(key)) {
      scope.variables.set(key, {
        name: expr.written,
        declarationLine: expr.span.line,
        typeName,
        state: NullCheckState.Unchecked,
        reads,
      });
    }
    return key;
  }

  /**
   * `expr` as a place: its syntax, each name in it the binding it resolves
   * to, which `reads` collects. A name after `.` is a field, not a read:
   * `h_ops.get` reads `h_ops`.
   */
  private placeOf(expr: TExpression, reads: string[]): string {
    switch (expr.kind) {
      case "parenthesized":
        return this.placeOf(expr.expression, reads);
      case "identifier": {
        const binding = this.bindingOf(expr.name);
        reads.push(binding);
        return binding;
      }
      case "literal":
        return expr.text;
      case "unary":
        return `${expr.operator}(${this.placeOf(expr.operand, reads)})`;
      case "binary":
        return `(${expr.operands
          .map(
            (operand, index) =>
              `${index === 0 ? "" : expr.operators[index - 1]}${this.placeOf(operand, reads)}`,
          )
          .join("")})`;
      case "postfix":
        return this.chainPlace(expr, reads);
      default:
        // A cast or a ternary reads what is inside it (#2559 review)
        for (const child of ExpressionChildren.of(expr)) {
          this.placeOf(child, reads);
        }
        return expr.written.replaceAll(/\s+/g, "");
    }
  }

  private chainPlace(
    expr: Extract<TExpression, { kind: "postfix" }>,
    reads: string[],
  ): string {
    const head = ExpressionShape.headOf(expr);
    let place: string;
    let ops = expr.ops;
    if (head.root !== null && head.identifier !== null) {
      place = `${head.identifier.name}#${head.root}`;
      reads.push(place);
      ops = ops.slice(head.opsConsumed);
    } else {
      place = this.placeOf(expr.primary, reads);
    }
    for (const op of ops) {
      switch (op.kind) {
        case "member":
          place += `.${op.name}`;
          break;
        case "subscript":
          place += `[${this.placeOf(op.start, reads)},${this.placeOf(op.length, reads)}]`;
          break;
        case "call":
          place += `(${op.arguments.map((arg) => this.placeOf(arg, reads)).join(",")})`;
          break;
        default:
          place += "?";
      }
    }
    return place;
  }

  /** The place `key` tracks, as `expr` spells it where the error is: a tracked place's key ends in `|` */
  private shown(key: string, expr: TExpression): string {
    if (!key.endsWith("|")) return key;
    return expr.kind === "parenthesized"
      ? this.shown(key, expr.expression)
      : expr.written;
  }

  // ========================================================================
  // Declarations and statements
  // ========================================================================

  declaration(declaration: TMemberDeclaration, scope: string | null): void {
    this.memberScope = scope;
    switch (declaration.kind) {
      case "function":
        this.function(declaration);
        return;
      case "variableDeclaration":
      case "constructorDeclaration":
        this.statement(declaration);
        return;
      default:
        for (const part of DeclarationParts.of(declaration)) {
          this.part(part);
        }
    }
  }

  private function(fn: IFunctionDeclarationSyntax): void {
    const scope = this.pushScope();
    this.functionScope = scope;
    for (const name of (fn.parameters ?? []).map((p) => p.name)) {
      scope.declared.set(name, ++this.lastBinding);
    }
    this.functionAt = fn.span;
    for (const global of this.fileScopeNullable) {
      if (global.scope === null) {
        this.trackGlobal(global.name, global.line, global.typeName);
      } else if (
        !scope.declared.has(global.name) &&
        this.bindingOf(global.name) === `${global.name}#this`
      ) {
        // ADR-057: a bare name reaches the scope's member before the global
        scope.variables.set(global.name, {
          name: global.name,
          declarationLine: global.line,
          typeName: global.typeName,
          state: NullCheckState.Unchecked,
          reads: [`${global.name}#this`],
        });
      }
    }
    for (const part of DeclarationParts.signature(fn)) this.part(part);
    for (const statement of fn.body.statements) {
      this.statement(statement);
    }
    this.popScope();
    this.functionScope = null;
    this.functionAt = null;
  }

  private statement(statement: TStatement): void {
    switch (statement.kind) {
      case "variableDeclaration": {
        const binding = ++this.lastBinding;
        this.variableDeclaration(statement, binding);
        this.ownParts(statement);
        // #2559: the initializer reads the enclosing `i` (it is emitted under another name), so `i` binds here after it
        this.currentScope?.declared.set(statement.name, binding);
        this.inVariableDeclarationWithNullable = false;
        return;
      }
      case "assignment":
        this.assignmentSite(statement);
        return;
      case "if":
        this.ifStatement(statement);
        return;
      case "while":
        this.whileStatement(statement);
        return;
      case "for":
        this.forStatement(statement);
        return;
      case "block":
        this.pushScope();
        for (const child of statement.statements) this.statement(child);
        this.popScope();
        return;
      case "forever":
        // A loop may stop before a guard inside it runs, so what one proves
        // stays inside (#2348 review)
        this.ownParts(statement);
        this.join([
          this.snapshot(),
          this.withNarrowed([], () => {
            for (const child of StatementChildren.of(statement)) {
              this.statement(child);
            }
          }),
        ]);
        return;
      case "switch":
        this.ownParts(statement);
        this.switchStatement(statement);
        return;
      default:
        this.ownParts(statement);
        for (const child of StatementChildren.of(statement)) {
          this.statement(child);
        }
    }
  }

  /**
   * Each case runs from the state before the switch. Past it a place is
   * checked when each case that runs past it left it checked, and, unless a
   * `default` makes one case always run (ADR-067), when it was before: as
   * past an `if` with and without its `else` (#2559 review)
   */
  private switchStatement(
    statement: Extract<TStatement, { kind: "switch" }>,
  ): void {
    const before = this.snapshot();
    const ends = statement.defaultCase === null ? [before] : [];
    const cases = [
      ...statement.cases.map((switchCase) => switchCase.body),
      ...(statement.defaultCase === null ? [] : [statement.defaultCase.body]),
    ];
    for (const body of cases) {
      this.restore(before);
      const end = this.withNarrowed([], () => {
        this.pushScope();
        for (const child of body.statements) this.statement(child);
        this.popScope();
      });
      const returns = body.statements.some((child) =>
        NullCheckWalk.alwaysReturns(child),
      );
      if (!returns) ends.push(end);
    }
    this.restore(before);
    this.join(ends);
  }

  private ownParts(statement: TStatement): void {
    for (const part of DeclarationParts.statement(statement)) {
      this.part(part);
    }
  }

  // ========================================================================
  // If/While Flow Analysis (E0908)
  // ========================================================================

  /** `c_var != NULL` or `c_var = NULL`, exactly; anything else checks nothing */
  private nullCheckIn(condition: TExpression): INullCheckCondition | null {
    if (condition.kind !== "binary" || condition.operands.length !== 2) {
      return null;
    }
    const operator = condition.operators[0];
    const variable = condition.operands[0];
    const nullLiteral = condition.operands[1];
    if (
      (operator !== "=" && operator !== "!=") ||
      nullLiteral.kind !== "literal" ||
      nullLiteral.literalKind !== "null"
    ) {
      return null;
    }
    const varName = this.trackedPlace(variable);
    return varName === null ? null : { varName, isNotNull: operator === "!=" };
  }

  /**
   * The `c_` names `condition` proves not NULL when it evaluates to
   * `outcome` (#2348 review): `c_x != NULL` when true, `c_x = NULL` when
   * false, each operand of a true `&&` and of a false `||`, and a `!`'s
   * operand the other way round -- as `x = false` and `x != true` are, E0701's
   * spelling of `!x`; `x = true` and `x != false` are `x`. Anything else
   * proves nothing.
   */
  private narrowedBy(
    condition: TExpression,
    outcome: boolean,
  ): readonly string[] {
    if (condition.kind === "parenthesized") {
      return this.narrowedBy(condition.expression, outcome);
    }
    if (condition.kind === "unary" && condition.operator === "!") {
      return this.narrowedBy(condition.operand, !outcome);
    }
    const compared = NullCheckWalk.comparedWithBool(condition);
    if (compared !== null) {
      return this.narrowedBy(
        compared.operand,
        compared.same ? outcome : !outcome,
      );
    }
    const check = this.nullCheckIn(condition);
    if (check !== null) {
      return check.isNotNull === outcome ? [check.varName] : [];
    }
    if (
      condition.kind === "binary" &&
      condition.level === (outcome ? "and" : "or")
    ) {
      return condition.operands.flatMap((operand) =>
        this.holding(this.narrowedBy(operand, outcome), [
          this.writtenAfter.get(operand) ?? new Set(),
        ]),
      );
    }
    return [];
  }

  /**
   * `x = true` or `x != false` (`same`), and `x = false` or `x != true`
   * (not): the bool `x` is compared with. Null for anything else.
   */
  private static comparedWithBool(
    condition: TExpression,
  ): { readonly operand: TExpression; readonly same: boolean } | null {
    if (condition.kind !== "binary" || condition.operands.length !== 2) {
      return null;
    }
    const operator = condition.operators[0];
    const literal = condition.operands[1];
    if (
      (operator !== "=" && operator !== "!=") ||
      literal.kind !== "literal" ||
      (literal.literalKind !== "true" && literal.literalKind !== "false")
    ) {
      return null;
    }
    return {
      operand: condition.operands[0],
      same: (literal.literalKind === "true") === (operator === "="),
    };
  }

  /** Every nullable variable visible here, innermost scope first */
  private visibleVariables(): INullableVariableState[] {
    const visible: INullableVariableState[] = [];
    for (let scope = this.currentScope; scope; scope = scope.parent) {
      visible.push(...scope.variables.values());
    }
    return visible;
  }

  /**
   * Walk `walk` with `names` checked, then as before: a NULL check holds only
   * where its condition decided control reached, and so does a guard clause
   * nested inside (#2348 review). Returns each place's state where `walk`
   * ended, assignments included, for the join after a branch (#2559 review).
   * The narrowing is undone after, so it is in what is returned too.
   */
  private withNarrowed(
    names: readonly string[],
    walk: () => void,
  ): Map<INullableVariableState, NullCheckState> {
    const before = this.snapshot();
    for (const name of names) {
      const state = this.lookupVariable(name);
      if (state !== null) state.state = NullCheckState.CheckedNotNull;
    }
    walk();
    const end = this.snapshot();
    for (const state of this.visibleVariables()) {
      // A place first tracked inside was unchecked before it
      const was = before.get(state) ?? NullCheckState.Unchecked;
      if (state.state === NullCheckState.CheckedNotNull) state.state = was;
    }
    return end;
  }

  /**
   * After paths that each ended in `ends`, a place is checked when every one
   * left it checked (#2559 review): `if (b) { fp <- f; } else { fp <- g; }`
   */
  private join(
    ends: readonly Map<INullableVariableState, NullCheckState>[],
  ): void {
    if (ends.length === 0) return;
    for (const state of this.visibleVariables()) {
      state.state = ends.every(
        (end) => end.get(state) === NullCheckState.CheckedNotNull,
      )
        ? NullCheckState.CheckedNotNull
        : NullCheckState.Unchecked;
    }
  }

  /** Each place's state here */
  private snapshot(): Map<INullableVariableState, NullCheckState> {
    return new Map(
      this.visibleVariables().map((state) => [state, state.state]),
    );
  }

  /** Set each place back to `states`, and one first tracked since to unchecked */
  private restore(states: Map<INullableVariableState, NullCheckState>): void {
    for (const state of this.visibleVariables()) {
      state.state = states.get(state) ?? NullCheckState.Unchecked;
    }
  }

  /**
   * A statement no path runs past: a return, a block holding one, or an `if`
   * whose two branches each are one. A return inside a loop or a switch may
   * never run, so it is not one (#2348 review).
   */
  private static alwaysReturns(statement: TStatement): boolean {
    switch (statement.kind) {
      case "return":
        return true;
      case "block":
        return statement.statements.some((child) =>
          NullCheckWalk.alwaysReturns(child),
        );
      case "if":
        return (
          statement.whenFalse !== null &&
          NullCheckWalk.alwaysReturns(statement.whenTrue) &&
          NullCheckWalk.alwaysReturns(statement.whenFalse)
        );
      default:
        return false;
    }
  }

  private ifStatement(statement: Extract<TStatement, { kind: "if" }>): void {
    const condition = statement.condition;
    this.expression(condition);
    const before = this.snapshot();
    const endTrue = this.withNarrowed(this.narrowedBy(condition, true), () =>
      this.statement(statement.whenTrue),
    );
    this.restore(before);
    const whenFalse = statement.whenFalse;
    // With no else, the false path is the condition alone: after
    // `if (c_var = C_NULL) { return; }` what a false condition proves holds
    const endFalse = this.withNarrowed(
      this.narrowedBy(condition, false),
      () => {
        if (whenFalse !== null) this.statement(whenFalse);
      },
    );
    // Past the `if`, a place is checked when each branch that runs past it
    // left it checked: one branch's assignment does not reach the other
    this.join([
      ...(NullCheckWalk.alwaysReturns(statement.whenTrue) ? [] : [endTrue]),
      ...(whenFalse !== null && NullCheckWalk.alwaysReturns(whenFalse)
        ? []
        : [endFalse]),
    ]);
  }

  private whileStatement(
    statement: Extract<TStatement, { kind: "while" }>,
  ): void {
    this.loop(statement.condition, () => this.statement(statement.body));
  }

  /**
   * A loop's body has what its condition proves checked, and no guard inside
   * it holds past it (#2348 review). ADR-026 has no `break`, so the loop
   * leaves only when its condition is false: past a condition that is the
   * check alone its variable is unchecked, whatever it was before. One that
   * is a check and more can be false with the variable set, so the variable
   * is past the loop what it was before or what the body made it.
   */
  private loop(condition: TExpression | null, body: () => void): void {
    if (condition !== null) this.expression(condition);
    const narrowed = condition === null ? [] : this.narrowedBy(condition, true);
    const before = this.snapshot();
    // The body may run no times
    this.join([before, this.withNarrowed(narrowed, body)]);
    const check = condition === null ? null : this.nullCheckIn(condition);
    if (check?.isNotNull) {
      this.updateVariableState(check.varName, NullCheckState.Unchecked);
    }
  }

  /**
   * A `for` is a `while` with an init before it and an update after its
   * body: each header assignment is the assignment a statement is (#1726)
   */
  private forStatement(loop: Extract<TStatement, { kind: "for" }>): void {
    this.pushScope();
    if (loop.init !== null) this.statement(loop.init);
    this.loop(loop.condition, () => {
      this.statement(loop.body);
      if (loop.update !== null) this.assignmentSite(loop.update);
    });
    this.popScope();
  }

  private assignmentSite(assignment: IAssignmentSyntax): void {
    this.assignment(assignment);
    this.expression(assignment.target);
    this.expression(assignment.value);
    this.inVariableDeclarationWithNullable = false;
    this.endChecksReading(assignment.target);
    const key = this.trackedPlace(assignment.target);
    const state = key === null ? null : this.lookupVariable(key);
    if (state?.reads != null && this.namesFunction(assignment.value)) {
      state.state = NullCheckState.CheckedNotNull;
    }
  }

  // ========================================================================
  // Expressions
  // ========================================================================

  private part(part: TSyntaxPart): void {
    for (const expr of ProgramExpressions.inPart(part)) this.expression(expr);
  }

  private expression(expr: TExpression): void {
    if (this.narrowingExpression(expr)) return;
    const isComparison =
      expr.kind === "binary" &&
      expr.operators.some((op) => op === "=" || op === "!=");
    if (isComparison) {
      this.inEqualityComparison = true;
      this.equalityComparisonOperands = expr.operands.flatMap((operand) =>
        operand.kind === "identifier" ? [operand] : [],
      );
    }
    if (expr.kind === "postfix") {
      this.postfix(expr);
    }
    if (expr.kind === "literal" && expr.literalKind === "null") {
      this.nullLiteral(expr);
    }
    for (const read of ProgramExpressions.readsIn(expr)) this.expression(read);
    // A call writes its arguments after it reads them: `record(cbs[i](), i)`
    if (expr.kind === "postfix") this.endChecksWrittenBy(expr);
    if (isComparison) {
      this.inEqualityComparison = false;
      this.equalityComparisonOperands = [];
    }
  }

  /**
   * `&&`, `||` and `?:` walk each operand with what the ones C evaluated
   * before it proved (#2348 review): `c_x != NULL && strlen(c_x) > 0`,
   * `c_x = NULL || strlen(c_x) = 0`, `c_x != NULL ? strlen(c_x) : 0`
   */
  private narrowingExpression(expr: TExpression): boolean {
    if (expr.kind === "ternary") {
      this.expression(expr.condition);
      // One arm runs, so each starts where the condition left off
      const before = this.snapshot();
      const endTrue = this.withNarrowed(
        this.narrowedBy(expr.condition, true),
        () => this.expression(expr.whenTrue),
      );
      this.restore(before);
      const endFalse = this.withNarrowed(
        this.narrowedBy(expr.condition, false),
        () => this.expression(expr.whenFalse),
      );
      this.join([endTrue, endFalse]);
      return true;
    }
    if (
      expr.kind !== "binary" ||
      (expr.level !== "and" && expr.level !== "or")
    ) {
      return false;
    }
    const reached = expr.level === "and";
    const writes: Set<INullableVariableState>[] = [];
    expr.operands.forEach((operand, index) => {
      const before = expr.operands
        .slice(0, index)
        .flatMap((earlier, at) =>
          this.holding(this.narrowedBy(earlier, reached), writes.slice(at + 1)),
        );
      writes.push(
        this.collectingWrites(() =>
          this.withNarrowed(before, () => this.expression(operand)),
        ),
      );
    });
    expr.operands.forEach((operand, at) => {
      this.writtenAfter.set(
        operand,
        new Set(writes.slice(at + 1).flatMap((written) => [...written])),
      );
    });
    return true;
  }

  private postfix(expr: Extract<TExpression, { kind: "postfix" }>): void {
    this.callsThroughPointers(expr);
    if (expr.primary.kind !== "identifier") return;
    const funcName = expr.primary.name;
    if (!expr.ops.some((op) => op.kind === "call")) return;
    const span = expr.span;

    // ADR-003 is NOT decided here. This walk sees a callee's NAME and nothing
    // about what it resolved to, so it answered "you imported this from C/C++"
    // for `pool_free` and `slot_is_free` defined in the same file (#1306
    // review). Call analysis runs first, knows the difference, and halts the
    // step loop before this analyzer is reached.

    if (
      NULLABLE_C_FUNCTIONS.has(funcName) &&
      !this.inEqualityComparison &&
      !this.inVariableDeclarationWithNullable
    ) {
      // Inside a NULL comparison the call is checked; inside a declaration or
      // assignment that stores it, E0905 or the `c_` prefix already decided
      this.analyzer.reportMissingNullCheck(funcName, span);
    }

    this.checkFunctionArgumentsForUncheckedVariables(expr.ops);
  }

  /**
   * #2559 review: an argument a call may write is assigned there, so a check
   * on a place that reads it ends (ArgumentWrite): `bump(i)` for `h_tab[i]`,
   * `clear(ops)` for `ops.get`. A cnx `mut` parameter takes a C pointer by
   * reference, and so does a C parameter 2.2 passes its address to:
   * `unset(&fp)` for a `getter_t*`. Passed as written, C has a copy of the
   * pointer and cannot set the pointer itself.
   */
  private endChecksWrittenBy(
    expr: Extract<TExpression, { kind: "postfix" }>,
  ): void {
    const scopePath = OperandTyper.scopePathAt(expr.span, this.context);
    for (const chainCall of FunctionReference.callsIn(
      expr,
      scopePath,
      this.context,
    )) {
      chainCall.call.arguments.forEach((arg, index) => {
        const cnxCallee =
          chainCall.cCallee === null && chainCall.callee !== null;
        const place = cnxCallee ? null : this.trackedPlace(arg);
        if (place !== null) {
          if (!this.passesAddress(chainCall, index, arg, place)) return;
          this.endCheckOn(place);
        } else if (!ArgumentWrite.writes(chainCall, index, this.context)) {
          return;
        }
        this.endChecksReading(arg);
      });
    }
  }

  /**
   * Whether a C callee's parameter takes the tracked place `arg` by its
   * address, as 2.2 writes the call (`CPointerParameter.takesAddressOf`), and
   * may store through it: `unset(&fp)` for a `getter_t*`, `close(&c_f)` for a
   * `FILE**`. A `c_` pointer is already one pointer deep, or as deep as its
   * type spells it; a C function pointer is a value of its typedef.
   */
  private passesAddress(
    chainCall: IChainCall,
    index: number,
    arg: TExpression,
    place: string,
  ): boolean {
    const callee = chainCall.cCallee;
    if (callee === null) return false;
    const pointerName = CCallee.functionPointerTypeName(arg, this.context);
    const typeName = pointerName ?? this.lookupVariable(place)?.typeName ?? "";
    const depth =
      pointerName === null ? Math.max(typeName.split("*").length - 1, 1) : 0;
    return CCallee.reachable(callee).some((signature) => {
      const parameter = signature.parameters[index];
      return (
        parameter !== undefined &&
        CPointerParameter.takesAddressOf(
          CPointerParameter.asRead(parameter).type,
          typeName,
          depth,
        ) &&
        CPointerParameter.storesThroughLast(parameter)
      );
    });
  }

  /** `place` may hold something else now, so no check on it holds */
  private endCheckOn(place: string): void {
    const state = this.lookupVariable(place);
    if (state === null) return;
    state.state = NullCheckState.Unchecked;
    this.writes?.add(state);
  }

  /**
   * A place that holds a call is a new value each time, so no check holds
   * for it: a call's result, `make_ops().get`, and an index a call gives,
   * `h_tab[idx()]` (#2559 review)
   */
  private static readsCall(place: TExpression): boolean {
    return ExpressionNodes.direct(place).some(
      (node) =>
        node.kind === "postfix" && node.ops.some((op) => op.kind === "call"),
    );
  }

  /** #2559: a C function pointer known not to be NULL: a cnx function, named */
  private namesFunction(value: TExpression): boolean {
    return (
      value.kind === "identifier" &&
      this.context.program.bindValue(
        this.context.sourceFile,
        null,
        value.name,
        value.span,
      )?.kind === "function"
    );
  }

  /** E0908: a call through a C function pointer before it is checked (#2559) */
  private callsThroughPointers(
    expr: Extract<TExpression, { kind: "postfix" }>,
  ): void {
    expr.ops.forEach((op, index) => {
      if (op.kind !== "call") return;
      const callee: TExpression =
        index === 0
          ? expr.primary
          : {
              ...expr,
              ops: expr.ops.slice(0, index),
              written: ExpressionShape.writtenThrough(expr, index),
            };
      const key = this.trackedPlace(callee);
      if (key === null) return;
      if (NullCheckWalk.readsCall(callee)) {
        this.analyzer.reportCallThroughResult(
          this.shown(key, callee),
          callee.span,
        );
      } else if (this.lookupVariable(key)?.state === NullCheckState.Unchecked) {
        this.analyzer.reportMissingNullCheckBeforeUse(
          this.shown(key, callee),
          callee.span,
        );
      }
    });
  }

  /** E0908: a `c_` variable passed to a call before it is checked */
  private checkFunctionArgumentsForUncheckedVariables(
    ops: Extract<TExpression, { kind: "postfix" }>["ops"],
  ): void {
    for (const op of ops) {
      if (op.kind !== "call") continue;
      for (const arg of op.arguments) {
        const named =
          arg.kind === "identifier" && NULLABLE_NAME.test(arg.name)
            ? arg.name
            : this.globalName(arg);
        const key = named === null ? null : this.trackedPlace(arg);
        if (
          key !== null &&
          this.lookupVariable(key)?.state === NullCheckState.Unchecked
        ) {
          this.analyzer.reportMissingNullCheckBeforeUse(
            this.shown(key, arg),
            arg.span,
          );
        }
      }
    }
  }

  private nullLiteral(expr: TExpression): void {
    const span = expr.span;
    if (!this.inEqualityComparison) {
      this.analyzer.reportInvalidNullUsage(span);
      return;
    }
    // NULL in a comparison is for c_ prefixed variables or nullable functions
    for (const operand of this.equalityComparisonOperands) {
      if (
        !NullCheckAnalyzer.hasNullablePrefix(operand.name) &&
        !NULLABLE_C_FUNCTIONS.has(operand.name) &&
        this.trackedPlace(operand) === null
      ) {
        this.analyzer.reportNullComparisonOnNonNullable(operand.name, span);
      }
    }
  }

  // ========================================================================
  // Storing a nullable call's result
  // ========================================================================

  /**
   * #2559: a local of a C function-pointer type, tracked in its own scope; one
   * set to a cnx function is not NULL until it is assigned again
   */
  private functionPointerDeclaration(
    statement: Extract<TStatement, { kind: "variableDeclaration" }>,
    binding: number,
  ): void {
    if (this.currentScope === null) return;
    if (
      CCallee.functionPointerType(statement.type.text, this.context) === null
    ) {
      return;
    }
    const initializer = statement.initializer;
    this.currentScope.variables.set(statement.name, {
      name: statement.name,
      declarationLine: statement.nameSpan.line,
      typeName: statement.type.text,
      state:
        initializer !== null && this.namesFunction(initializer)
          ? NullCheckState.CheckedNotNull
          : NullCheckState.Unchecked,
      reads: [`${statement.name}#${binding}`],
    });
  }

  private variableDeclaration(
    statement: Extract<TStatement, { kind: "variableDeclaration" }>,
    binding: number,
  ): void {
    const varName = statement.name;
    const typeName = statement.type.text;
    // 1-indexed column
    const span = {
      ...statement.nameSpan,
      column: statement.nameSpan.column + 1,
    };

    // E0908: Register c_ prefixed variables for flow tracking
    if (NullCheckAnalyzer.hasNullablePrefix(varName)) {
      this.registerNullableVariable(varName, typeName, span.line);
    }
    this.functionPointerDeclaration(statement, binding);
    if (!statement.initializer) return;

    const funcName = NullCheckWalk.nullableCallIn(statement.initializer);
    if (funcName !== null) {
      this.inVariableDeclarationWithNullable = true;
      if (!NullCheckAnalyzer.hasNullablePrefix(varName)) {
        this.analyzer.reportMissingCPrefix(varName, typeName, funcName, span);
      }
      return;
    }

    // E0906: a c_ prefix needs a nullable type when no nullable call is stored
    if (
      NullCheckAnalyzer.hasNullablePrefix(varName) &&
      !NullCheckAnalyzer.isNullableCType(typeName)
    ) {
      this.analyzer.reportInvalidCPrefix(varName, typeName, span);
    }
  }

  /** #2559: an assignment to a name a checked C function pointer reads ends its check */
  private endChecksReading(target: TExpression): void {
    if (target.kind === "parenthesized") {
      this.endChecksReading(target.expression);
      return;
    }
    const head = ExpressionShape.headOf(target);
    const written = head.identifier?.name;
    if (written === undefined) return;
    const binding =
      head.root === "global" || head.root === "this"
        ? `${written}#${head.root}`
        : this.bindingOf(written);
    for (const state of this.visibleVariables()) {
      if (state.reads?.includes(binding) === true) {
        state.state = NullCheckState.Unchecked;
        this.writes?.add(state);
      }
    }
  }

  /** The places a check on ended while `walk` ran */
  private collectingWrites(walk: () => void): Set<INullableVariableState> {
    const outer = this.writes;
    const writes = new Set<INullableVariableState>();
    this.writes = writes;
    walk();
    this.writes = outer;
    for (const state of writes) outer?.add(state);
    return writes;
  }

  /** `names` less those a check on ended in one of `writes` */
  private holding(
    names: readonly string[],
    writes: readonly ReadonlySet<INullableVariableState>[],
  ): string[] {
    return names.filter((name) => {
      const state = this.lookupVariable(name);
      return state === null || !writes.some((written) => written.has(state));
    });
  }

  private assignment(statement: IAssignmentSyntax): void {
    const funcName = NullCheckWalk.nullableCallIn(statement.value);
    if (funcName === null) return;
    const varName = statement.target.written;
    // ADR-046: Allow reassignment to c_ prefixed variables (e.g., in while loops)
    if (NullCheckAnalyzer.hasNullablePrefix(varName)) {
      this.inVariableDeclarationWithNullable = true;
      // E0908: Reset state to Unchecked on reassignment from nullable function
      this.updateVariableState(varName, NullCheckState.Unchecked);
      return;
    }
    this.analyzer.reportInvalidStorage(varName, funcName, statement.span);
  }

  /**
   * The nullable C function an expression calls, if any: a bare `fgets(...)`
   * or `global.fgets(...)`. A member `obj.fgets()`, `this.fgets()` or
   * `my_fgets()` is not one; matching the joined text found them all (#1991).
   */
  private static nullableCallIn(expr: TExpression): string | null {
    const callees = new Set<string>();
    for (const node of ExpressionNodes.of({
      kind: "expression",
      expression: expr,
      constant: false,
    })) {
      if (node.kind !== "postfix") continue;
      const head = ExpressionShape.headOf(node);
      if (
        head.identifier !== null &&
        head.root !== "this" &&
        head.ops[head.opsConsumed]?.kind === "call"
      ) {
        callees.add(head.identifier.name);
      }
    }
    for (const funcName of NULLABLE_C_FUNCTIONS.keys()) {
      if (callees.has(funcName)) return funcName;
    }
    return null;
  }
}

/**
 * Analyzes cnx AST for NULL safety violations
 */
class NullCheckAnalyzer {
  private errors: INullCheckError[] = [];

  private readonly context: IAnalysisContext;

  constructor(context: IAnalysisContext) {
    this.context = context;
  }

  /** Analyze 1.2's syntax for NULL safety errors */
  public analyze(program: IProgramSyntax): INullCheckError[] {
    this.errors = [];
    const walk = new NullCheckWalk(this, this.context);
    for (const member of program.members) {
      walk.declaration(member.declaration, member.scope);
    }
    return this.errors;
  }

  /**
   * Report error: stream function used without NULL check
   */
  public reportMissingNullCheck(funcName: string, span: ISourceSpan): void {
    this.errors.push({
      code: "E0901",
      functionName: funcName,
      span,
      message: `C library function '${funcName}' can return NULL - must check result`,
      helpText: `Use: if (${funcName}(...) != C_NULL) { ... }`,
    });
  }

  /**
   * Report error: NULL used outside comparison context
   */
  public reportInvalidNullUsage(span: ISourceSpan): void {
    this.errors.push({
      code: "E0903",
      functionName: "C_NULL",
      span,
      message: "C_NULL can only be used in comparison context",
      helpText: "Use: if (func(...) != C_NULL) or if (func(...) = C_NULL)",
    });
  }

  /**
   * Report error: trying to store stream function result in variable
   */
  public reportInvalidStorage(
    varName: string,
    funcName: string,
    span: ISourceSpan,
  ): void {
    this.errors.push({
      code: "E0904",
      functionName: funcName,
      span,
      message: `Cannot store '${funcName}' return value in variable '${varName}'`,
      helpText: `C library pointer returns cannot be stored. Use direct comparison: if (${funcName}(...) != C_NULL)`,
    });
  }

  /**
   * Report error: missing c_ prefix for nullable C type (E0905)
   */
  public reportMissingCPrefix(
    varName: string,
    typeName: string,
    funcName: string,
    span: ISourceSpan,
  ): void {
    this.errors.push({
      code: "E0905",
      functionName: funcName,
      span,
      message: `Missing 'c_' prefix for nullable C type '${typeName}'`,
      helpText: `Variable '${varName}' stores nullable pointer from '${funcName}'. Use: ${typeName} c_${varName} <- ${funcName}(...)`,
    });
  }

  /**
   * Report error: c_ prefix on non-nullable type (E0906)
   */
  public reportInvalidCPrefix(
    varName: string,
    typeName: string,
    span: ISourceSpan,
  ): void {
    this.errors.push({
      code: "E0906",
      functionName: varName,
      span,
      message: `Invalid 'c_' prefix on non-nullable type '${typeName}'`,
      helpText: `The 'c_' prefix is only for nullable C pointer types. Use: ${typeName} ${varName.substring(2)} <- ...`,
    });
  }

  /**
   * Report error: NULL comparison on non-nullable variable (E0907)
   */
  public reportNullComparisonOnNonNullable(
    varName: string,
    span: ISourceSpan,
  ): void {
    this.errors.push({
      code: "E0907",
      functionName: varName,
      span,
      message: `NULL comparison on non-nullable variable '${varName}'`,
      helpText: `Only a 'c_' variable or a C function pointer can be compared to C_NULL. cnx variables are never null.`,
    });
  }

  /**
   * Report error: c_ variable used without prior NULL check (E0908)
   */
  /** E0908 (#2559): a call through a C function pointer read from a call's result */
  public reportCallThroughResult(place: string, span: ISourceSpan): void {
    this.errors.push({
      code: "E0908",
      functionName: place,
      span,
      message: `C function pointer '${place}' is called without a C_NULL check`,
      helpText: `It holds a call -- a call's result, or an index a call gives -- so it can be another pointer each time it is read and no check holds for it: store it in a variable and check that for C_NULL first (ADR-046).`,
    });
  }

  public reportMissingNullCheckBeforeUse(
    varName: string,
    span: ISourceSpan,
  ): void {
    this.errors.push({
      code: "E0908",
      functionName: varName,
      span,
      message: `Nullable variable '${varName}' used without NULL check`,
      helpText: `Check for NULL before use: if (${varName} != C_NULL) { ... }`,
    });
  }

  // ========================================================================
  // c_ Prefix Validation Helpers (ADR-046)
  // ========================================================================

  /**
   * Check if variable name has required c_ prefix for nullable C types
   */
  public static hasNullablePrefix(varName: string): boolean {
    return varName.startsWith("c_");
  }

  /**
   * Check if a type is a nullable C pointer type
   * Currently checks for FILE and pointer returns from NULLABLE_C_FUNCTIONS
   */
  public static isNullableCType(typeName: string): boolean {
    // FILE is always nullable
    if (typeName === "FILE") return true;
    // cstring (char*) from C functions is nullable
    if (typeName === "cstring") return true;
    // Pointer types from C headers
    if (typeName.endsWith("*")) return true;
    return false;
  }
}

export default NullCheckAnalyzer;
