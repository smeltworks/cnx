/**
 * Printer for the cnx Prettier plugin (#1364).
 *
 * Prints ANTLR's parse tree directly. Every case dispatches on the *generated*
 * rule index (`CnxParser.RULE_*`), so `tests/rule-coverage.test.ts` can assert
 * that no grammar rule is unhandled -- which is what turns "the grammar grew
 * and the formatter did not" into a CI failure instead of silent bit-rot.
 *
 * The one invariant every layout function must hold: **print every child
 * exactly once**. Comments are anchored to tokens, so consuming a token and
 * discarding its doc -- synthesizing `","` in its place, say -- deletes that
 * token's comments. Only whitespace is ever synthesized here.
 *
 * Note that the `cursor.done()` check in `printNode` catches a child that was
 * never *consumed*, not one consumed and then dropped. Three comment-loss bugs
 * of the second kind reached review before that distinction was clear.
 *
 * Formatting style (asserted by the tests beside this folder):
 * - 4-space indentation
 * - Same-line braces: `void foo() {`
 * - Spaced assignment: `x <- 5`
 * - A blank line is kept where the author left one above a declaration, a
 *   statement, a member or an item of an initializer, and on either side of a
 *   comment on its own line. Several of them become one. In a block or an
 *   initializer, one directly behind the opening bracket is kept only above a
 *   comment, and one directly above the closing bracket is dropped
 * - A comment stays on the line of the token before it if the author wrote it
 *   there, and has a line of its own otherwise. A line comment ends its line
 */

import { ParserRuleContext, TerminalNode } from "antlr4ng";
import { AstPath, Doc, ParserOptions, doc } from "prettier";

import { CnxParser } from "../../src/cnx/PARSE/2-Parse/grammar/CnxParser";

import ChildCursor from "./childCursor";
import Cst from "./cst";
import TCstNode from "./types/TCstNode";

const {
  group,
  indent,
  join,
  hardline,
  softline,
  line,
  lineSuffix,
  breakParent,
  trim,
} = doc.builders;

/** What a layout tells the child it prints. */
interface IPrintArguments {
  /** The layout has started a line for the child, so the child must not. */
  startsLine: boolean;
}

type TPath = AstPath<TCstNode>;
type TPrintFn = (path: TPath, printArguments?: IPrintArguments) => Doc;

/** Modifiers that may precede a type in a declaration, in grammar order. */
const DECLARATION_MODIFIERS: ReadonlySet<number> = new Set([
  CnxParser.RULE_atomicModifier,
  CnxParser.RULE_volatileModifier,
  CnxParser.RULE_constModifier,
  CnxParser.RULE_mutModifier,
  CnxParser.RULE_overflowModifier,
]);

/** Array dimensions behind a declared name: `name[4][4]`. */
const NAME_DIMENSIONS: ReadonlySet<number> = new Set([
  CnxParser.RULE_arrayDimension,
]);

/** Rules with nothing between their children. */
const CONCATENATED_RULES: ReadonlySet<number> = new Set([
  CnxParser.RULE_includeDirective,
  CnxParser.RULE_defineDirective,
  CnxParser.RULE_conditionalDirective,
  CnxParser.RULE_pragmaDirective,
  CnxParser.RULE_visibilityModifier,
  CnxParser.RULE_accessModifier,
  CnxParser.RULE_memberName,
  CnxParser.RULE_bitmapType,
  CnxParser.RULE_constModifier,
  CnxParser.RULE_mutModifier,
  CnxParser.RULE_volatileModifier,
  CnxParser.RULE_overflowModifier,
  CnxParser.RULE_atomicModifier,
  CnxParser.RULE_assignmentOperator,
  CnxParser.RULE_primitiveType,
  CnxParser.RULE_userType,
  CnxParser.RULE_literal,
  CnxParser.RULE_caseLabel,
  CnxParser.RULE_scopedType,
  CnxParser.RULE_globalType,
  CnxParser.RULE_qualifiedType,
  CnxParser.RULE_stringType,
  // `u8[4]`, `a.b[i]`, `(expr)`, `-x`, `f();`. A cast is not one of them:
  // `(clamp T)x` spaces its modifier (ADR-044).
  CnxParser.RULE_arrayType,
  CnxParser.RULE_arrayTypeDimension,
  CnxParser.RULE_arrayDimension,
  CnxParser.RULE_assignmentTarget,
  CnxParser.RULE_primaryExpression,
  CnxParser.RULE_postfixExpression,
  CnxParser.RULE_unaryExpression,
  CnxParser.RULE_sizeofExpression,
  CnxParser.RULE_expressionStatement,
]);

/**
 * Rules that are a bare choice between alternatives: the layout belongs to
 * whichever alternative was taken, so they delegate to their only child.
 */
const DELEGATING_RULES: ReadonlySet<number> = new Set([
  CnxParser.RULE_preprocessorDirective,
  CnxParser.RULE_declaration,
  CnxParser.RULE_statement,
  CnxParser.RULE_expression,
  CnxParser.RULE_forInit,
  CnxParser.RULE_registerEntry,
  CnxParser.RULE_arrayInitializerElement,
  CnxParser.RULE_templateArgument,
  CnxParser.RULE_type,
  CnxParser.RULE_bitmapFieldType,
]);

/** Rules with a space between all their children. */
const SPACED_RULES: ReadonlySet<number> = new Set([
  // Left-associative binary chains, all of the shape `operand (OP operand)*`
  CnxParser.RULE_orExpression,
  CnxParser.RULE_andExpression,
  CnxParser.RULE_equalityExpression,
  CnxParser.RULE_relationalExpression,
  CnxParser.RULE_bitwiseOrExpression,
  CnxParser.RULE_bitwiseXorExpression,
  CnxParser.RULE_bitwiseAndExpression,
  CnxParser.RULE_shiftExpression,
  CnxParser.RULE_additiveExpression,
  CnxParser.RULE_multiplicativeExpression,
  // Members: `private u32 x;`, `0x04 rw u32 DATA`, `rw u32 DATA`, `RED <- 1`
  CnxParser.RULE_scopeMember,
  CnxParser.RULE_registerMember,
  CnxParser.RULE_registerGroupMember,
  CnxParser.RULE_enumMember,
  // Statements: `critical { }`, `forever { }`, `case A || B { }`, and what
  // stands between the semicolons of a `for`, `i <- 0`
  CnxParser.RULE_criticalStatement,
  CnxParser.RULE_foreverStatement,
  CnxParser.RULE_switchCase,
  CnxParser.RULE_forAssignment,
  CnxParser.RULE_forUpdate,
]);

/** Comma-separated lists that share one layout: `item (',' item)*`. */
const COMMA_LIST_RULES: ReadonlySet<number> = new Set([
  CnxParser.RULE_parameterList,
  CnxParser.RULE_argumentList,
  CnxParser.RULE_constructorArgumentList,
  CnxParser.RULE_templateArgumentList,
]);

// ============================================================================
// Tokens and their comments
// ============================================================================

/**
 * Tokens that start a line at the indentation of the statement they continue,
 * as the comments above them do. Two of them also open an initializer, which
 * `printInitializer` indents as a whole.
 */
const STATEMENT_LEVEL_TOKENS: ReadonlySet<number> = new Set([
  CnxParser.LBRACE,
  CnxParser.LBRACKET,
  CnxParser.IF,
  CnxParser.ELSE,
  CnxParser.WHILE,
]);

/** The same for the tokens alone: a comment above them is indented. */
const CLOSING_TOKENS: ReadonlySet<number> = new Set([
  CnxParser.RBRACE,
  CnxParser.RBRACKET,
  CnxParser.RPAREN,
  CnxParser.SEMI,
  CnxParser.COMMA,
]);

/** What a layout gives a line of its own: an item, or a comment above one. */
interface ILine {
  doc: Doc;
  blankLineAbove: boolean;
  startsWithComment: boolean;
}

/** Break to a line, below a blank one where the author left one. */
function startLine(current: ILine, separator: Doc): Doc {
  return [separator, current.blankLineAbove ? hardline : "", current.doc];
}

/** Lines below each other, the first of which the caller has started. */
function joinLines(lines: ILine[], separator: Doc): Doc[] {
  return lines.map((current, index) =>
    index === 0 ? current.doc : startLine(current, separator),
  );
}

/** The comments above a token, each on its own line. */
function leadingLines(node: TCstNode): ILine[] {
  return Cst.surroundingsOf(node).leading.map((comment) => ({
    // `breakParent`: a list that holds such a line is broken over several
    doc: [comment.value, breakParent],
    blankLineAbove: comment.blankLineAbove,
    startsWithComment: true,
  }));
}

/**
 * A token's text and the comments that trail it, on the line where it ends.
 *
 * Whatever comes next starts a new line below a line comment, so all that a
 * layout can have put in between is a space, and `trim` takes it out again.
 * `lineSuffix` leaves the comment out of the width that decides whether a list
 * fits its line, and `breakParent` breaks the list that the comment stands in.
 */
function printTokenBody(node: TCstNode): Doc[] {
  // The lexer reads the blanks behind a directive into its text. Printed, each
  // run would add one more in front of the directive's comment.
  const parts: Doc[] = [Cst.textOf(node).trimEnd()];
  for (const comment of Cst.surroundingsOf(node).trailing) {
    if (comment.block) parts.push(" ", comment.value);
    else parts.push(lineSuffix([trim, " ", comment.value]), breakParent);
  }
  return parts;
}

/**
 * Print a token with the comments around it.
 *
 * The parser calls a comment trailing exactly when it shares a line with the
 * token before it, so a leading comment has to start a line, or the next run
 * reads it as trailing something else and moves it. A line comment ends its
 * line, so the token behind one starts a line too. In the middle of a statement
 * nobody else breaks the line; an item of a list gets its line from the layout.
 */
function printToken(node: TerminalNode, startsLine: boolean): Doc[] {
  const { leading, blankLineAbove } = Cst.surroundingsOf(node);
  const lines: ILine[] = [
    ...leadingLines(node),
    {
      doc: printTokenBody(node),
      // In the middle of a statement only a comment has blank lines around it
      blankLineAbove: blankLineAbove && leading.length > 0,
      startsWithComment: false,
    },
  ];
  if (startsLine || !Cst.needsLine(node)) return joinLines(lines, hardline);

  const started = lines.map((current) => startLine(current, hardline));
  const tokenType = node.symbol.type;
  if (STATEMENT_LEVEL_TOKENS.has(tokenType)) return started;
  if (!CLOSING_TOKENS.has(tokenType)) return [indent(started)];
  return [indent(started.slice(0, -1)), ...started.slice(-1)];
}

// ============================================================================
// Shared layout
// ============================================================================

/**
 * The items up to the closing bracket or the end of the file, a line each.
 *
 * A comma is printed with the item before it, not synthesized: a comment such
 * as `RED <- 0, // implicit` is anchored to the comma, so consuming the comma
 * without printing it deletes the comment. For the same reason the comma that
 * the grammar allows behind the last item stays.
 */
function takeItems(cursor: ChildCursor): ILine[] {
  const items: ILine[] = [];
  while (cursor.peekRule() !== null) {
    const item = cursor.takeItem();
    const { leading, blankLineAbove } = Cst.surroundingsOf(item.node);
    items.push({
      doc: [item.doc, cursor.takeIfText(",") ?? ""],
      blankLineAbove: leading[0]?.blankLineAbove ?? blankLineAbove,
      startsWithComment: leading.length > 0,
    });
  }
  return items;
}

/**
 * An opening bracket, the items behind it, and the closing one.
 *
 * `edge` is the break inside either bracket and `separator` the one between two
 * items. Where these can be spaces, the list keeps to one line when it fits.
 *
 * The comments above the closing bracket were written at the end of the list,
 * so they are laid out as its last lines. The brackets themselves are not part
 * of the group: a comment outside them must not break the list.
 */
function printBracketed(cursor: ChildCursor, edge: Doc, separator: Doc): Doc {
  const open = cursor.takeChild();
  const items = takeItems(cursor);
  const close = cursor.takeChild();
  const { trailing } = Cst.surroundingsOf(open.node);
  const lines = [...items, ...leadingLines(close.node)];
  if (lines.length === 0) {
    return [open.doc, trailing.length > 0 ? " " : "", close.doc];
  }
  const contents = lines.map((current, index) => {
    if (index > 0) return startLine(current, separator);
    // Behind the bracket itself only a comment keeps the blank line above it
    const { startsWithComment, blankLineAbove } = current;
    return startLine(
      { ...current, blankLineAbove: startsWithComment && blankLineAbove },
      edge,
    );
  });
  return [
    open.doc,
    group([indent(contents), edge], {
      // A line comment behind the bracket ends the line there
      shouldBreak: trailing.some((comment) => !comment.block),
    }),
    ...printTokenBody(close.node),
  ];
}

/** `{ ... }` with each item on its own line: `'{' item* '}'`, commas or not. */
function printBlock(cursor: ChildCursor): Doc {
  return printBracketed(cursor, hardline, hardline);
}

/** Every remaining child with nothing between them. */
function printConcatenated(cursor: ChildCursor): Doc {
  return cursor.takeRest();
}

/** Every remaining child with a space between them. */
function printSpaced(cursor: ChildCursor): Doc {
  return join(" ", cursor.takeRest());
}

/** `modifiers type name dimensions`, which every declaration of a name has. */
function printDeclaredName(cursor: ChildCursor): Doc[] {
  const modifiers = cursor.takeWhileRule(DECLARATION_MODIFIERS);
  const type = cursor.take();
  const name = cursor.take();
  const dimensions = cursor.takeWhileRule(NAME_DIMENSIONS);
  return [join(" ", [...modifiers, type, name]), ...dimensions];
}

/** `keyword (condition)`, which an `if`, a `while` and a `switch` have. */
function printCondition(cursor: ChildCursor): Doc[] {
  return [cursor.take(), " ", cursor.take(), cursor.take(), cursor.take()];
}

// ============================================================================
// Top level
// ============================================================================

function printProgram(cursor: ChildCursor): Doc {
  const declarations = takeItems(cursor);
  // Comments after the last declaration anchor to EOF, which has no text to
  // print: only the lines above it are laid out.
  const endOfFile = cursor.takeChild();
  const lines = [...declarations, ...leadingLines(endOfFile.node)];
  return [...joinLines(lines, hardline), hardline];
}

// ============================================================================
// Declarations
// ============================================================================

/** `keyword name { ... }`: a scope, register, struct, enum or bitmap. */
function printNamedBlock(cursor: ChildCursor): Doc {
  return [cursor.take(), " ", cursor.take(), " ", printBlock(cursor)];
}

/** ADR-072: `offset { access type name, ... }`, members sharing one offset */
function printRegisterGroup(cursor: ChildCursor): Doc {
  return [cursor.take(), " ", printBlock(cursor)];
}

/** `GpioMode MODE0[2]`: the enum a field holds is spaced from its name (#2583) */
function printBitmapMember(cursor: ChildCursor): Doc {
  const type = cursor.takeIfRule(CnxParser.RULE_bitmapFieldType);
  const rest = printConcatenated(cursor);
  return type === null ? rest : [type, " ", rest];
}

/**
 * A variable, a parameter, a field or a loop's variable: `mut u8 name <- 1;`.
 *
 * What is behind the name runs into it, unless it is a value: the semicolon, or
 * the parentheses of a C++ constructor, `Type name(constArg, ...);` (#375), and
 * of a register instance, `GpioPort GPIO1(0x401B8000);` (ADR-072).
 */
function printDeclaration(cursor: ChildCursor): Doc {
  const parts = printDeclaredName(cursor);
  const arrow = cursor.takeIfText("<-");
  if (arrow !== null) parts.push(" ", arrow, " ", cursor.take());
  return [...parts, printConcatenated(cursor)];
}

function printFunctionDeclaration(cursor: ChildCursor): Doc {
  const declared = printDeclaredName(cursor);
  const open = cursor.take();
  const parameters = cursor.takeIfRule(CnxParser.RULE_parameterList);
  const close = cursor.take();
  return [...declared, open, parameters ?? "", close, " ", cursor.take()];
}

/** `(T)x`, or `(clamp T)x` with ADR-044's modifier spaced from the type */
function printCastExpression(cursor: ChildCursor): Doc {
  const open = cursor.take();
  const modifier = cursor.takeIfRule(CnxParser.RULE_overflowModifier);
  const type = cursor.take();
  const close = cursor.take();
  const operand = cursor.take();
  return [
    open,
    ...(modifier === null ? [] : [modifier, " "]),
    type,
    close,
    operand,
  ];
}

/** ADR-044's bounds, `(low, high)`, which the modifier's keyword runs into */
function printOverflowBounds(cursor: ChildCursor): Doc {
  const open = cursor.take();
  const low = cursor.take();
  const comma = cursor.take();
  const high = cursor.take();
  const close = cursor.take();
  return [open, low, comma, " ", high, close];
}

// ============================================================================
// Statements
// ============================================================================

function printAssignmentStatement(cursor: ChildCursor): Doc {
  const target = cursor.take();
  const operator = cursor.take();
  const value = cursor.take();
  return [target, " ", operator, " ", value, cursor.take()];
}

function printPostfixOperation(cursor: ChildCursor): Doc {
  const parts: Doc[] = [cursor.take()];
  while (cursor.remaining() > 0) {
    if (cursor.peekText() === ",") {
      // The bit-range form is `'[' expression ',' expression ']'`. Print the
      // comma rather than synthesizing one: a comment written after it is
      // anchored to that token, and discarding its doc deletes the comment.
      parts.push(cursor.take(), " ");
      continue;
    }
    parts.push(cursor.take());
  }
  return parts;
}

/** `if (condition) statement else statement`, or `while (condition) ...` */
function printConditional(cursor: ChildCursor): Doc {
  return [...printCondition(cursor), " ", printSpaced(cursor)];
}

function printDoWhileStatement(cursor: ChildCursor): Doc {
  const keyword = cursor.take();
  const body = cursor.take();
  const condition = printCondition(cursor);
  return [keyword, " ", body, " ", ...condition, cursor.take()];
}

function printForStatement(cursor: ChildCursor): Doc {
  const keyword = cursor.take();
  const open = cursor.take();
  const initializer = cursor.takeIfRule(CnxParser.RULE_forInit);
  const firstSemicolon = cursor.take();
  const condition = cursor.takeIfRule(CnxParser.RULE_expression);
  const secondSemicolon = cursor.take();
  const update = cursor.takeIfRule(CnxParser.RULE_forUpdate);
  const close = cursor.take();
  return [
    keyword,
    " ",
    open,
    initializer ?? "",
    firstSemicolon,
    " ",
    condition ?? "",
    secondSemicolon,
    " ",
    update ?? "",
    close,
    " ",
    cursor.take(),
  ];
}

function printReturnStatement(cursor: ChildCursor): Doc {
  const keyword = cursor.take();
  const value = cursor.takeIfRule(CnxParser.RULE_expression);
  const semicolon = cursor.take();
  return value === null
    ? [keyword, semicolon]
    : [keyword, " ", value, semicolon];
}

function printSwitchStatement(cursor: ChildCursor): Doc {
  return [...printCondition(cursor), " ", printBlock(cursor)];
}

function printDefaultCase(cursor: ChildCursor): Doc {
  const keyword = cursor.take();
  const parts: Doc[] = [keyword];
  const open = cursor.takeIfText("(");
  if (open !== null) parts.push(open, cursor.take(), cursor.take());
  parts.push(" ", cursor.take());
  return parts;
}

// ============================================================================
// Expressions
// ============================================================================

function printTernaryExpression(cursor: ChildCursor): Doc {
  // ADR-022 requires the parentheses, so the ternary form always starts with
  // the `(` token; the non-ternary alternative is a lone orExpression.
  const open = cursor.takeIfText("(");
  if (open === null) return cursor.take();
  const condition = cursor.take();
  const close = cursor.take();
  return [open, condition, close, " ", printSpaced(cursor)];
}

/** `{ a: 1 }` or `[1, 2]`, on one line when it fits. */
function printInitializer(cursor: ChildCursor, edge: Doc): Doc {
  // One that comments put on a new line is indented with everything in it
  const isContinuation = cursor.peekNeedsLine();
  const initializer = printBracketed(cursor, edge, line);
  return isContinuation ? indent(initializer) : initializer;
}

function printStructInitializer(cursor: ChildCursor): Doc {
  return printInitializer(cursor, line);
}

function printFieldInitializerList(cursor: ChildCursor): Doc {
  return joinLines(takeItems(cursor), line);
}

function printFieldInitializer(cursor: ChildCursor): Doc {
  const name = cursor.take();
  const colon = cursor.take();
  return [name, colon, " ", cursor.take()];
}

function printArrayInitializer(cursor: ChildCursor): Doc {
  // ADR-035's fill-all form, `[0*]`, holds an expression where a list has items
  if (cursor.peekRule(1) === CnxParser.RULE_expression) {
    return printConcatenated(cursor);
  }
  return printInitializer(cursor, softline);
}

function printCommaList(cursor: ChildCursor): Doc {
  const parts: Doc[] = [cursor.take()];
  while (!cursor.done()) parts.push(cursor.take(), " ", cursor.take());
  return parts;
}

// ============================================================================
// Types
// ============================================================================

function printTemplateType(cursor: ChildCursor): Doc {
  const name = cursor.take();
  const open = cursor.take();
  const argumentList = cursor.takeChild();
  const close = cursor.take();
  // `Container<Pair<A, B>>` lexes `>>` as a right shift, exactly as it did in
  // C++ before C++11. A nested template must keep the separating space, or the
  // formatter emits a file it cannot itself parse.
  const closesNestedTemplate = Cst.textOf(argumentList.node).endsWith(">");
  return [name, open, argumentList.doc, closesNestedTemplate ? " " : "", close];
}

// ============================================================================
// Dispatcher
// ============================================================================

/**
 * Layout per grammar rule, keyed by the *generated* rule index.
 *
 * A map rather than a switch so the set of handled rules is derived from the
 * dispatcher itself. `Printer.handledRuleIndices()` reads it directly, which is
 * what lets `tests/rule-coverage.test.ts` compare the printer against
 * `CnxParser.ruleNames` without maintaining a second list that could drift --
 * the drift being exactly how this plugin rotted for seven months.
 */
const RULE_LAYOUTS: ReadonlyMap<number, (cursor: ChildCursor) => Doc> = new Map(
  [
    [CnxParser.RULE_program, printProgram],
    [CnxParser.RULE_scopeDeclaration, printNamedBlock],
    [CnxParser.RULE_registerDeclaration, printNamedBlock],
    [CnxParser.RULE_bitmapMember, printBitmapMember],
    [CnxParser.RULE_registerGroup, printRegisterGroup],
    [CnxParser.RULE_structDeclaration, printNamedBlock],
    [CnxParser.RULE_structMember, printDeclaration],
    [CnxParser.RULE_enumDeclaration, printNamedBlock],
    [CnxParser.RULE_bitmapDeclaration, printNamedBlock],
    [CnxParser.RULE_functionDeclaration, printFunctionDeclaration],
    [CnxParser.RULE_castExpression, printCastExpression],
    [CnxParser.RULE_parameter, printDeclaration],
    [CnxParser.RULE_overflowBounds, printOverflowBounds],
    [CnxParser.RULE_variableDeclaration, printDeclaration],
    [CnxParser.RULE_block, printBlock],
    [CnxParser.RULE_assignmentStatement, printAssignmentStatement],
    [CnxParser.RULE_postfixTargetOp, printPostfixOperation],
    [CnxParser.RULE_postfixOp, printPostfixOperation],
    [CnxParser.RULE_ifStatement, printConditional],
    [CnxParser.RULE_whileStatement, printConditional],
    [CnxParser.RULE_doWhileStatement, printDoWhileStatement],
    [CnxParser.RULE_forStatement, printForStatement],
    [CnxParser.RULE_forVarDecl, printDeclaration],
    [CnxParser.RULE_returnStatement, printReturnStatement],
    [CnxParser.RULE_switchStatement, printSwitchStatement],
    [CnxParser.RULE_defaultCase, printDefaultCase],
    [CnxParser.RULE_ternaryExpression, printTernaryExpression],
    [CnxParser.RULE_structInitializer, printStructInitializer],
    [CnxParser.RULE_fieldInitializerList, printFieldInitializerList],
    [CnxParser.RULE_fieldInitializer, printFieldInitializer],
    [CnxParser.RULE_arrayInitializer, printArrayInitializer],
    [CnxParser.RULE_templateType, printTemplateType],
  ],
);

function printRule(cursor: ChildCursor, ruleIndex: number): Doc {
  if (CONCATENATED_RULES.has(ruleIndex)) return printConcatenated(cursor);
  if (DELEGATING_RULES.has(ruleIndex)) return printConcatenated(cursor);
  if (SPACED_RULES.has(ruleIndex)) return printSpaced(cursor);
  if (COMMA_LIST_RULES.has(ruleIndex)) return printCommaList(cursor);

  const layout = RULE_LAYOUTS.get(ruleIndex);
  if (layout !== undefined) return layout(cursor);

  // Never silently pass text through: a formatter that guesses at an unknown
  // construct can mangle it. Refusing leaves the file untouched.
  throw new Error(
    `cnx formatter has no layout for grammar rule '${Cst.ruleNameOf(ruleIndex)}'`,
  );
}

function printNode(
  path: TPath,
  printChildNode: TPrintFn,
  startsLine: boolean,
): Doc {
  const node = path.node;
  if (Cst.isTerminal(node)) return printToken(node, startsLine);

  const cursor = ChildCursor.over(
    node,
    startsLine,
    (index, childStartsLine) => {
      const contextPath = path as AstPath<ParserRuleContext>;
      return contextPath.call(
        (childPath) =>
          printChildNode(childPath as TPath, { startsLine: childStartsLine }),
        "children",
        index,
      );
    },
  );
  const result = printRule(cursor, node.ruleIndex);

  if (!cursor.done()) {
    // A layout that leaves children behind has dropped their text and any
    // comments anchored to them. Fail loudly rather than emit a lossy file.
    throw new Error(
      `cnx formatter left ${cursor.remaining()} child node(s) unprinted in rule '${Cst.ruleNameOf(node.ruleIndex)}'`,
    );
  }
  return result;
}

class CnxPrinter {
  /** Prettier's printer entry point. */
  static print(
    path: TPath,
    _options: ParserOptions<TCstNode>,
    printChildNode: TPrintFn,
    printArguments?: IPrintArguments,
  ): Doc {
    return printNode(path, printChildNode, printArguments?.startsLine ?? false);
  }

  /**
   * Every grammar rule index this printer can lay out.
   *
   * Derived from the dispatcher, never hand-listed: a hand-listed copy is the
   * same second model of the grammar that let the previous plugin rot.
   * @public the grammar list rule-coverage.test.ts enumerates; a hand-listed copy would be a second list
   */
  static handledRuleIndices(): Set<number> {
    return new Set<number>([
      ...CONCATENATED_RULES,
      ...DELEGATING_RULES,
      ...SPACED_RULES,
      ...COMMA_LIST_RULES,
      ...RULE_LAYOUTS.keys(),
    ]);
  }
}

export default CnxPrinter;
