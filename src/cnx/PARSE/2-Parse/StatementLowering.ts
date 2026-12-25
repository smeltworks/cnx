import MemberName from "./MemberName";
import { type ParserRuleContext, type ParseTree, TerminalNode } from "antlr4ng";
import * as Parser from "./grammar/CnxParser";
import SyntaxLowering from "./SyntaxLowering";
import ParserUtils from "../../utils/ParserUtils";
import ChainRoot from "./ChainRoot";
import type ISourceSpan from "../../types/ISourceSpan";
import ASSIGNMENT_OPERATORS from "../../types/syntax/ASSIGNMENT_OPERATORS";
import type IAssignmentSyntax from "../../types/syntax/IAssignmentSyntax";
import type IVariableDeclarationSyntax from "../../types/syntax/IVariableDeclarationSyntax";
import COMPOUND_BINARY_OPERATORS from "../../types/syntax/COMPOUND_BINARY_OPERATORS";
import type TBinaryLevel from "../../types/syntax/TBinaryLevel";
import type TCompoundOperator from "../../types/syntax/TCompoundOperator";
import type TCaseLabelSyntax from "../../types/syntax/TCaseLabelSyntax";
import type TExpression from "../../types/syntax/TExpression";
import type TStatement from "../../types/syntax/TStatement";
import type TBlockSyntax from "../../types/syntax/TBlockSyntax";

/** The grammar level of the operator each compound applies */
const COMPOUND_LEVELS: Readonly<Record<TCompoundOperator, TBinaryLevel>> = {
  "+<-": "additive",
  "-<-": "additive",
  "*<-": "multiplicative",
  "/<-": "multiplicative",
  "%<-": "multiplicative",
  "&<-": "bitwiseAnd",
  "|<-": "bitwiseOr",
  "^<-": "bitwiseXor",
  "<<<-": "shift",
  ">><-": "shift",
};

const ASSIGNMENT_OPERATOR_SET: ReadonlySet<string> = new Set(
  ASSIGNMENT_OPERATORS,
);

/**
 * Statements as plain data (#1932), beside `SyntaxLowering`'s expressions and
 * types. Like it, this decides nothing: it records what was written, one kind
 * per `statement` alternative.
 */
class StatementLowering {
  static block(ctx: Parser.BlockContext): TBlockSyntax {
    return {
      statements: ctx.statement().map((s) => StatementLowering.statement(s)),
      ...SyntaxLowering.node(ctx),
    };
  }

  static statement(ctx: Parser.StatementContext): TStatement {
    const node = SyntaxLowering.node(ctx);
    const declaration = ctx.variableDeclaration();
    if (declaration) {
      return StatementLowering.isWholeDeclaration(declaration)
        ? StatementLowering.declaration(declaration)
        : StatementLowering.missing(ctx);
    }
    const assignment = ctx.assignmentStatement();
    if (assignment) {
      const lowered = StatementLowering.assignmentOrNull(assignment);
      return lowered
        ? { kind: "assignment", ...lowered }
        : StatementLowering.missing(ctx);
    }
    const expression = ctx.expressionStatement();
    if (expression) {
      return {
        kind: "expression",
        expression: StatementLowering.expressionOf(expression),
        ...node,
      };
    }
    return StatementLowering.control(ctx) ?? StatementLowering.nested(ctx);
  }

  /** The assignment, or null when the parser repaired its target or operator */
  private static assignmentOrNull(
    ctx:
      | Parser.AssignmentStatementContext
      | Parser.ForAssignmentContext
      | Parser.ForUpdateContext,
  ): IAssignmentSyntax | null {
    const target = ctx.assignmentTarget();
    const operatorCtx = ctx.assignmentOperator();
    if (!target || !operatorCtx) return null;
    const operator = operatorCtx.getText();
    if (!ASSIGNMENT_OPERATOR_SET.has(operator)) return null;
    const operatorSpan = ParserUtils.getSpan(operatorCtx);
    const written = StatementLowering.expressionOf(ctx);
    const lowered = {
      target: SyntaxLowering.assignmentTarget(target),
      operatorSpan,
      ...SyntaxLowering.node(ctx),
    };
    if (operator === "<-") {
      return { ...lowered, value: written, compound: null };
    }
    const compound = operator as TCompoundOperator;
    const binary = COMPOUND_BINARY_OPERATORS[compound];
    return {
      ...lowered,
      value: StatementLowering.unfolded(lowered.target, compound, written),
      compound: { operator: compound, binary, operand: written, operatorSpan },
    };
  }

  /** How `e` reads as the right operand of `t op e`: grouped when it is an operation */
  private static grouped(operand: TExpression): string {
    return operand.kind === "binary" || operand.kind === "ternary"
      ? `(${operand.written})`
      : operand.written;
  }

  /**
   * ADR-024: `t op<- e` is `t <- t op e`, evaluated at the target's type.
   * The left operand is the target itself: the one location is read and
   * written, and its subscripts are evaluated once, so the operation holds
   * the target's own node and every walk meets it once. `e` is its right
   * operand, whole:
   * `t -<- a - b` is `t - (a - b)`, a level whose operand is a level
   */
  private static unfolded(
    target: TExpression,
    compound: TCompoundOperator,
    operand: TExpression,
  ): TExpression {
    const operator = COMPOUND_BINARY_OPERATORS[compound];
    const read = target;
    return {
      kind: "binary",
      level: COMPOUND_LEVELS[compound],
      operands: [read, operand],
      operators: [operator],
      span: {
        ...read.span,
        endLine: operand.span.endLine,
        endColumn: operand.span.endColumn,
      },
      written: `${read.written} ${operator} ${StatementLowering.grouped(operand)}`,
    };
  }

  /** A declaration with its type and a name the parser did not invent */
  private static isWholeDeclaration(ctx: {
    type(): Parser.TypeContext | null;
    IDENTIFIER(): { readonly symbol: { readonly tokenIndex: number } } | null;
  }): boolean {
    const identifier = ctx.IDENTIFIER();
    return (
      ctx.type() !== null &&
      identifier !== null &&
      identifier.symbol.tokenIndex >= 0
    );
  }

  private static missing(ctx: ParserRuleContext): TStatement {
    return { kind: "missing", ...SyntaxLowering.node(ctx) };
  }

  /** A required statement child; a repaired parse may lack it */
  private static statementOrMissing(
    child: Parser.StatementContext | null | undefined,
    parent: ParserRuleContext,
  ): TStatement {
    return child
      ? StatementLowering.statement(child)
      : StatementLowering.missing(parent);
  }

  /** Where a declaration's name is written; a use binds to it from inside */
  private static nameSpan(identifier: TerminalNode): ISourceSpan {
    return ParserUtils.getSpan({
      start: identifier.symbol,
      stop: identifier.symbol,
    });
  }

  /**
   * #1643 (ADR-030): whether a declaration spells its own name, written bare,
   * past its declarator -- in an initializer or constructor arguments. The
   * declaration is not defined until it closes, so that spelling binds the
   * declaration it shadows; `this.x`, `global.x` and `.x` follow a `.`, and a
   * struct initializer's `x:` names a field.
   */
  private static spellsOwnName(
    ctx: Parser.VariableDeclarationContext | Parser.ForVarDeclContext,
  ): boolean {
    const declarator = ctx.IDENTIFIER();
    const name = declarator.getText();
    let isPastDeclarator = false;
    let previous = "";
    let spells = false;
    const visit = (node: ParseTree): void => {
      if (node instanceof TerminalNode) {
        spells ||=
          isPastDeclarator &&
          node.symbol.type === Parser.CnxParser.IDENTIFIER &&
          node.getText() === name &&
          previous !== "." &&
          !StatementLowering.isFieldKey(node);
        isPastDeclarator ||= node === declarator;
        previous = node.getText();
        return;
      }
      for (let i = 0; i < node.getChildCount(); i++) {
        const child = node.getChild(i);
        if (child) {
          visit(child);
        }
      }
    };
    visit(ctx);
    return spells;
  }

  /** Whether a terminal is the field name of a struct initializer's `x: v` */
  private static isFieldKey(node: TerminalNode): boolean {
    const parent = node.parent?.parent;
    return (
      parent instanceof Parser.FieldInitializerContext &&
      MemberName.terminal(parent.memberName()) === node
    );
  }

  static variableDeclaration(
    ctx: Parser.VariableDeclarationContext | Parser.ForVarDeclContext,
  ): IVariableDeclarationSyntax {
    const identifier = ctx.IDENTIFIER();
    const atomic = ctx.atomicModifier() !== null;
    return {
      modifiers: {
        atomic,
        // ADR-049: `atomic` implies `volatile` and `mut`. Each is stored here,
        // written or implied, so no later pass derives it from `atomic` again,
        // and either written beside `atomic` adds nothing: `atomic volatile
        // mut u32` lowers to exactly what `atomic u32` does
        volatile: ctx.volatileModifier() !== null || atomic,
        const:
          ctx instanceof Parser.VariableDeclarationContext &&
          ctx.constModifier() !== null,
        mut: ctx.mutModifier() !== null || atomic,
        overflow: SyntaxLowering.overflow(ctx.overflowModifier()),
        overflowBounds: SyntaxLowering.overflowBounds(ctx.overflowModifier()),
      },
      type: SyntaxLowering.type(ctx.type()),
      name: identifier.getText(),
      nameSpan: StatementLowering.nameSpan(identifier),
      dimensions: ctx.arrayDimension().map((dimension) => {
        const size = dimension.expression();
        return size ? SyntaxLowering.expression(size) : null;
      }),
      dimensionSpans: ctx
        .arrayDimension()
        .map((dimension) => ParserUtils.getSpan(dimension)),
      initializer: StatementLowering.optionalExpression(ctx.expression()),
      spellsOwnName: StatementLowering.spellsOwnName(ctx),
      ...SyntaxLowering.node(ctx),
    };
  }

  static declaration(
    ctx: Parser.VariableDeclarationContext,
  ): Extract<
    TStatement,
    { kind: "variableDeclaration" | "constructorDeclaration" }
  > {
    const constructorArguments = ctx.constructorArgumentList();
    const address = ctx.LPAREN() ? ctx.expression() : null;
    if (address) {
      return {
        kind: "constructorDeclaration",
        type: SyntaxLowering.type(ctx.type()),
        name: ctx.IDENTIFIER().getText(),
        nameSpan: StatementLowering.nameSpan(ctx.IDENTIFIER()),
        arguments: [],
        spellsOwnName: StatementLowering.spellsOwnName(ctx),
        address: SyntaxLowering.expression(address),
        ...SyntaxLowering.node(ctx),
      };
    }
    if (!constructorArguments) {
      return {
        kind: "variableDeclaration",
        ...StatementLowering.variableDeclaration(ctx),
      };
    }
    return {
      kind: "constructorDeclaration",
      type: SyntaxLowering.type(ctx.type()),
      name: ctx.IDENTIFIER().getText(),
      nameSpan: StatementLowering.nameSpan(ctx.IDENTIFIER()),
      arguments: constructorArguments.IDENTIFIER().map((argument) => ({
        name: argument.getText(),
        span: ParserUtils.getSpan({
          start: argument.symbol,
          stop: argument.symbol,
        }),
        written: argument.getText(),
      })),
      spellsOwnName: StatementLowering.spellsOwnName(ctx),
      address: null,
      ...SyntaxLowering.node(ctx),
    };
  }

  private static control(ctx: Parser.StatementContext): TStatement | null {
    const node = SyntaxLowering.node(ctx);
    const ifStatement = ctx.ifStatement();
    if (ifStatement) {
      const [whenTrue, whenFalse] = ifStatement.statement();
      return {
        kind: "if",
        condition: StatementLowering.expressionOf(ifStatement),
        whenTrue: StatementLowering.statementOrMissing(whenTrue, ifStatement),
        whenFalse: whenFalse ? StatementLowering.statement(whenFalse) : null,
        ...node,
      };
    }
    const whileStatement = ctx.whileStatement();
    if (whileStatement) {
      return {
        kind: "while",
        condition: StatementLowering.expressionOf(whileStatement),
        body: StatementLowering.statementOrMissing(
          whileStatement.statement(),
          whileStatement,
        ),
        ...node,
      };
    }
    const doWhile = ctx.doWhileStatement();
    if (doWhile) {
      if (!doWhile.block()) return StatementLowering.missing(ctx);
      return {
        kind: "doWhile",
        body: StatementLowering.block(doWhile.block()),
        condition: StatementLowering.expressionOf(doWhile),
        ...node,
      };
    }
    const forStatement = ctx.forStatement();
    if (forStatement) return StatementLowering.forLoop(forStatement, ctx);
    const forever = ctx.foreverStatement();
    if (forever) {
      if (!forever.block()) return StatementLowering.missing(ctx);
      return {
        kind: "forever",
        body: StatementLowering.block(forever.block()),
        ...node,
      };
    }
    const switchStatement = ctx.switchStatement();
    if (switchStatement)
      return StatementLowering.switchOf(switchStatement, ctx);
    const returnStatement = ctx.returnStatement();
    if (returnStatement) {
      return {
        kind: "return",
        value: StatementLowering.optionalExpression(
          returnStatement.expression(),
        ),
        ...node,
      };
    }
    return null;
  }

  private static nested(ctx: Parser.StatementContext): TStatement {
    const node = SyntaxLowering.node(ctx);
    const critical = ctx.criticalStatement();
    if (critical) {
      if (!critical.block()) return StatementLowering.missing(ctx);
      return {
        kind: "critical",
        body: StatementLowering.block(critical.block()),
        ...node,
      };
    }
    const block = ctx.block();
    if (!block) return StatementLowering.missing(ctx);
    return {
      kind: "block",
      statements: block.statement().map((s) => StatementLowering.statement(s)),
      ...node,
    };
  }

  private static forLoop(
    ctx: Parser.ForStatementContext,
    statement: Parser.StatementContext,
  ): TStatement {
    const init = StatementLowering.forInitOf(ctx.forInit());
    const updateCtx = ctx.forUpdate();
    const update = updateCtx
      ? StatementLowering.assignmentOrNull(updateCtx)
      : null;
    if (init === undefined || (updateCtx && update === null)) {
      return StatementLowering.missing(statement);
    }
    return {
      kind: "for",
      init,
      condition: StatementLowering.optionalExpression(ctx.expression()),
      update,
      body: StatementLowering.statementOrMissing(ctx.statement(), ctx),
      ...SyntaxLowering.node(statement),
    };
  }

  /** The for header's init; undefined when the parser repaired it */
  private static forInitOf(
    init: Parser.ForInitContext | null,
  ): Extract<TStatement, { kind: "for" }>["init"] | undefined {
    const declaration = init?.forVarDecl();
    if (declaration) {
      return StatementLowering.isWholeDeclaration(declaration)
        ? {
            kind: "variableDeclaration",
            ...StatementLowering.variableDeclaration(declaration),
          }
        : undefined;
    }
    const assignment = init?.forAssignment();
    if (!assignment) return null;
    const lowered = StatementLowering.assignmentOrNull(assignment);
    return lowered ? { kind: "assignment", ...lowered } : undefined;
  }

  private static switchOf(
    ctx: Parser.SwitchStatementContext,
    statement: Parser.StatementContext,
  ): TStatement {
    const defaultCase = ctx.defaultCase();
    if (
      ctx.switchCase().some((switchCase) => !switchCase.block()) ||
      (defaultCase && !defaultCase.block())
    ) {
      return StatementLowering.missing(statement);
    }
    return {
      kind: "switch",
      subject: StatementLowering.expressionOf(ctx),
      cases: ctx.switchCase().map((switchCase) => ({
        labels: switchCase
          .caseLabel()
          .map((label) => StatementLowering.caseLabel(label)),
        body: StatementLowering.block(switchCase.block()),
        ...SyntaxLowering.node(switchCase),
      })),
      defaultCase: defaultCase
        ? {
            count: defaultCase.INTEGER_LITERAL()?.getText() ?? null,
            body: StatementLowering.block(defaultCase.block()),
            ...SyntaxLowering.node(defaultCase),
          }
        : null,
      ...SyntaxLowering.node(statement),
    };
  }

  static caseLabel(ctx: Parser.CaseLabelContext): TCaseLabelSyntax {
    const node = SyntaxLowering.node(ctx);
    const negative = ctx.children?.[0]?.getText() === "-";
    const qualified = ctx.qualifiedType();
    if (qualified) {
      const names = qualified.IDENTIFIER();
      return {
        kind: "qualified",
        root: ChainRoot.ofCaseLabel(ctx),
        path: names.map((id) => id.getText()),
        headSpan: ParserUtils.getSpan({
          start: names[0].symbol,
          stop: names[0].symbol,
        }),
        ...node,
      };
    }
    const identifier = ctx.IDENTIFIER();
    if (identifier) {
      return {
        kind: "identifier",
        root: ChainRoot.ofCaseLabel(ctx),
        name: identifier.getText(),
        nameSpan: ParserUtils.getSpan({
          start: identifier.symbol,
          stop: identifier.symbol,
        }),
        ...node,
      };
    }
    const integer = ctx.INTEGER_LITERAL();
    if (integer) {
      return { kind: "integer", text: integer.getText(), negative, ...node };
    }
    const hex = ctx.HEX_LITERAL();
    if (hex) return { kind: "hex", text: hex.getText(), negative, ...node };
    const binary = ctx.BINARY_LITERAL();
    if (binary) return { kind: "binary", text: binary.getText(), ...node };
    const char = ctx.CHAR_LITERAL();
    if (char) return { kind: "char", text: char.getText(), ...node };
    return { kind: "missing", ...node };
  }

  /** A required `expression` child; a recovered parse may still lack it */
  private static expressionOf(
    ctx: ParserRuleContext & { expression(): Parser.ExpressionContext | null },
  ): TExpression {
    const expression = ctx.expression();
    return expression
      ? SyntaxLowering.expression(expression)
      : SyntaxLowering.missing(ctx);
  }

  private static optionalExpression(
    ctx: Parser.ExpressionContext | null,
  ): TExpression | null {
    return ctx ? SyntaxLowering.expression(ctx) : null;
  }
}

export default StatementLowering;
