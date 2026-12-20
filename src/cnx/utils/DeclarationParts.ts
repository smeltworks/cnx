import invariant from "./invariant";
import type IFunctionDeclarationSyntax from "../types/syntax/IFunctionDeclarationSyntax";
import type ISyntaxNode from "../types/syntax/ISyntaxNode";
import type IVariableDeclarationSyntax from "../types/syntax/IVariableDeclarationSyntax";
import type TMemberDeclaration from "../types/syntax/TMemberDeclaration";
import type TExpression from "../types/syntax/TExpression";
import type TStatement from "../types/syntax/TStatement";
import type TSyntaxPart from "../types/syntax/TSyntaxPart";
import type IAssignmentSyntax from "../types/syntax/IAssignmentSyntax";
import WrittenOperand from "./WrittenOperand";
import type TPartsReading from "../types/syntax/TPartsReading";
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
  /**
   * `omitted`: statements in a function body that 2.2 decided write nothing
   * (#1791). `reading`: which value a compound assignment has (`TPartsReading`)
   */
  static of(
    declaration: TMemberDeclaration,
    omitted: ReadonlySet<ISyntaxNode> = new Set(),
    reading: TPartsReading = "judged",
  ): readonly TSyntaxPart[] {
    switch (declaration.kind) {
      case "variableDeclaration":
      case "constructorDeclaration":
        return DeclarationParts.statement(declaration);
      case "function":
        return [
          ...DeclarationParts.signature(declaration),
          ...DeclarationParts.statements(
            declaration.body.statements,
            omitted,
            reading,
          ),
        ];
      case "register":
        return [
          ...declaration.members.flatMap((member) => [
            TypeParts.part(member.type, member.overflow, member.overflowBounds),
            DeclarationParts.expression(member.offset),
          ]),
        ];
      case "struct":
        return declaration.fields.flatMap((field) => [
          TypeParts.part(field.type, field.overflow, field.overflowBounds),
          ...TypeParts.dimensions(field.dimensions),
        ]);
      case "enum":
        return declaration.members.flatMap((member) =>
          member.value === null
            ? []
            : [DeclarationParts.expression(member.value, true)],
        );
      case "bitmap":
        // #2583: the enum a field holds is a type position like any other.
        // An integer field writes no type, so it has no type part to carry
        // its modifier: ADR-044 gives a bitmap field one (a one-bit field is
        // a bool, E0955), and the check reads it from the member (#2592)
        return declaration.members.flatMap((member) => {
          invariant(
            member.type !== null || member.overflow === null,
            `a modifier on bitmap field '${member.name}' has no type part to reach ADR-044's check`,
          );
          return member.type === null
            ? []
            : [
                TypeParts.part(
                  member.type,
                  member.overflow,
                  member.overflowBounds,
                ),
              ];
        });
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
      TypeParts.part(fn.returnType, fn.returnOverflow, fn.returnOverflowBounds),
      ...(fn.parameters ?? []).flatMap((parameter) => [
        TypeParts.part(
          parameter.type,
          parameter.overflow,
          parameter.overflowBounds,
        ),
        ...TypeParts.dimensions(parameter.dimensions),
      ]),
    ];
  }

  /** Each statement's parts and its nested statements', but none of `omitted`'s own */
  static statements(
    statements: readonly TStatement[],
    omitted: ReadonlySet<ISyntaxNode> = new Set(),
    reading: TPartsReading = "judged",
  ): readonly TSyntaxPart[] {
    return statements.flatMap((statement) => [
      ...(omitted.has(statement)
        ? []
        : DeclarationParts.statement(statement, omitted, reading)),
      ...DeclarationParts.statements(
        StatementChildren.of(statement),
        omitted,
        reading,
      ),
    ]);
  }

  /** The statement's own parts, not those of statements nested in it */
  static statement(
    statement: TStatement,
    omitted: ReadonlySet<ISyntaxNode> = new Set(),
    reading: TPartsReading = "judged",
  ): readonly TSyntaxPart[] {
    switch (statement.kind) {
      case "variableDeclaration":
        return DeclarationParts.variable(statement);
      case "constructorDeclaration": {
        // A class instance's type: ADR-044 places no modifier on one
        const type = TypeParts.part(statement.type, null, null);
        return statement.address
          ? [type, DeclarationParts.expression(statement.address)]
          : [type];
      }
      case "assignment":
        return DeclarationParts.assignment(statement, reading);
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
            : DeclarationParts.statement(statement.init, omitted, reading)),
          ...DeclarationParts.expressions([statement.condition]),
          ...(statement.update === null
            ? []
            : DeclarationParts.assignment(statement.update, reading)),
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

  /**
   * An assignment's target and value. A compound's value is its operation,
   * `t op e` (ADR-024), whose left operand reads the target through the
   * target's own root and subscripts: judged, that operation is the whole
   * assignment, so each subscript is judged once; written, the C keeps
   * `t op= e`, so the target and `e`
   */
  private static assignment(
    site: IAssignmentSyntax,
    reading: TPartsReading,
  ): readonly TSyntaxPart[] {
    if (site.compound !== null && reading === "judged") {
      return DeclarationParts.expressions([site.value]);
    }
    return DeclarationParts.expressions([site.target, WrittenOperand.of(site)]);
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
  private static variableType(
    variable: IVariableDeclarationSyntax,
  ): TSyntaxPart {
    return TypeParts.part(
      variable.type,
      variable.modifiers.overflow,
      variable.modifiers.overflowBounds,
    );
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
