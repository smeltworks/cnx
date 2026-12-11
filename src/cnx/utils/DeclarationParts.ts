import type IFunctionDeclarationSyntax from "../types/syntax/IFunctionDeclarationSyntax";
import type ISyntaxNode from "../types/syntax/ISyntaxNode";
import type IVariableDeclarationSyntax from "../types/syntax/IVariableDeclarationSyntax";
import type TMemberDeclaration from "../types/syntax/TMemberDeclaration";
import type TExpression from "../types/syntax/TExpression";
import type TOverflowBehavior from "../types/TOverflowBehavior";
import type TStatement from "../types/syntax/TStatement";
import type TSyntaxPart from "../types/syntax/TSyntaxPart";
import type TTypeSyntax from "../types/syntax/TTypeSyntax";
import StatementChildren from "./StatementChildren";
import TypeParts from "./TypeParts";

/**
 * Every outermost type and expression 1.2 returned for one declaration, in
 * source order, through its scope members and its function body's statements:
 * each written type, initializer, dimension, enum value, register address and
 * offset, condition, assignment side, return value and expression statement.
 * What is inside each one is `TypeParts`' and `ExpressionChildren`'s. Every
 * declaration and statement kind has an arm, so a new kind does not compile
 * until it is placed (#1991).
 */
class DeclarationParts {
  /** `omitted`: statements in a function body that 2.2 decided write nothing (#1791) */
  static of(
    declaration: TMemberDeclaration,
    omitted: ReadonlySet<ISyntaxNode> = new Set(),
  ): readonly TSyntaxPart[] {
    switch (declaration.kind) {
      case "variableDeclaration":
      case "constructorDeclaration":
        return DeclarationParts.statement(declaration);
      case "function":
        return [
          ...DeclarationParts.signature(declaration),
          ...DeclarationParts.statements(declaration.body.statements, omitted),
        ];
      case "register":
        return [
          ...declaration.members.flatMap((member) => [
            DeclarationParts.type(member.type, null),
            DeclarationParts.expression(member.offset),
          ]),
        ];
      case "struct":
        return declaration.fields.flatMap((field) => [
          DeclarationParts.type(field.type, field.overflow),
          ...TypeParts.dimensions(field.dimensions),
        ]);
      case "enum":
        return declaration.members.flatMap((member) =>
          member.value === null
            ? []
            : [DeclarationParts.expression(member.value, true)],
        );
      case "bitmap":
        // #2583: the enum a field holds is a type position like any other
        return declaration.members.flatMap((member) =>
          member.type === null
            ? []
            : [DeclarationParts.type(member.type, null)],
        );
      case "missing":
        return [];
      default: {
        const unplaced: never = declaration;
        return unplaced;
      }
    }
  }

  /** A function's return type, then each parameter's type and dimensions */
  static signature(fn: IFunctionDeclarationSyntax): readonly TSyntaxPart[] {
    return [
      DeclarationParts.type(fn.returnType, fn.returnOverflow),
      ...(fn.parameters ?? []).flatMap((parameter) => [
        DeclarationParts.type(parameter.type, null),
        ...TypeParts.dimensions(parameter.dimensions),
      ]),
    ];
  }

  /** Each statement's parts and its nested statements', but none of `omitted`'s own */
  static statements(
    statements: readonly TStatement[],
    omitted: ReadonlySet<ISyntaxNode> = new Set(),
  ): readonly TSyntaxPart[] {
    return statements.flatMap((statement) => [
      ...(omitted.has(statement)
        ? []
        : DeclarationParts.statement(statement, omitted)),
      ...DeclarationParts.statements(StatementChildren.of(statement), omitted),
    ]);
  }

  /** The statement's own parts, not those of statements nested in it */
  static statement(
    statement: TStatement,
    omitted: ReadonlySet<ISyntaxNode> = new Set(),
  ): readonly TSyntaxPart[] {
    switch (statement.kind) {
      case "variableDeclaration":
        return DeclarationParts.variable(statement);
      case "constructorDeclaration":
        return statement.address
          ? [
              DeclarationParts.type(statement.type, null),
              DeclarationParts.expression(statement.address),
            ]
          : [DeclarationParts.type(statement.type, null)];
      case "assignment":
        return DeclarationParts.expressions([
          statement.target,
          statement.value,
        ]);
      case "expression":
        return [DeclarationParts.expression(statement.expression)];
      case "if":
      case "while":
      case "doWhile":
        return [DeclarationParts.expression(statement.condition)];
      case "for":
        return [
          ...(statement.init === null || omitted.has(statement.init)
            ? []
            : DeclarationParts.statement(statement.init)),
          ...DeclarationParts.expressions([
            statement.condition,
            statement.update?.target ?? null,
            statement.update?.value ?? null,
          ]),
        ];
      case "switch":
        return [DeclarationParts.expression(statement.subject)];
      case "return":
        return DeclarationParts.expressions([statement.value]);
      case "forever":
      case "critical":
      case "block":
      case "missing":
        return [];
      default: {
        const unplaced: never = statement;
        return unplaced;
      }
    }
  }

  private static variable(
    variable: IVariableDeclarationSyntax,
  ): readonly TSyntaxPart[] {
    return [
      DeclarationParts.variableType(variable),
      ...TypeParts.dimensions(variable.dimensions),
      ...DeclarationParts.expressions([variable.initializer]),
    ];
  }

  /** A variable's written type, with the `clamp` or `wrap` written on it */
  static variableType(variable: IVariableDeclarationSyntax): TSyntaxPart {
    return DeclarationParts.type(variable.type, variable.modifiers.overflow);
  }

  private static type(
    type: TTypeSyntax,
    overflow: TOverflowBehavior | null,
  ): TSyntaxPart {
    return { kind: "type", type, overflow };
  }

  private static expression(
    expression: TExpression,
    constant = false,
  ): TSyntaxPart {
    return { kind: "expression", expression, constant };
  }

  private static expressions(
    expressions: ReadonlyArray<TExpression | null>,
  ): readonly TSyntaxPart[] {
    return expressions.flatMap((expression) =>
      expression === null ? [] : [DeclarationParts.expression(expression)],
    );
  }
}

export default DeclarationParts;
