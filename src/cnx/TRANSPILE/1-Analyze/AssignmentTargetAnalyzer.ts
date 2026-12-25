/**
 * E0981: an assignment's target names a function or an enum's member.
 *
 * Neither is a variable, and C rejects the write ("lvalue required as left
 * operand of assignment"). A name a header macro replaces is left to C, which
 * may expand it to a variable, as `errno` is. A struct's, bitmap's or
 * register's type is E0897's, named where a value goes, read or written; an
 * enum's type and a scope are no rule's yet.
 */

import ExpressionShape from "../../utils/ExpressionShape";
import StatementNodes from "../../utils/StatementNodes";
import BareEnumMemberAnalyzer from "./BareEnumMemberAnalyzer";
import NamedConstant from "./helpers/NamedConstant";
import type IBaseAnalysisError from "./types/IBaseAnalysisError";
import type IAnalysisContext from "./types/IAnalysisContext";
import type INamedConstant from "./types/INamedConstant";
import type IProgramSyntax from "../../types/syntax/IProgramSyntax";
import type TExpression from "../../types/syntax/TExpression";

const NAMED = {
  function: {
    as: "a function",
    help: "A function is called, not assigned. To choose a function while the program runs, assign it to a `mut` variable of a callback type (ADR-029).",
  },
  "enum member": {
    as: "an enum member",
    help: "An enum member is a constant (ADR-017). Assign it to a `mut` variable of its enum.",
  },
} as const;

class AssignmentTargetAnalyzer {
  constructor(private readonly context: IAnalysisContext) {}

  /** Every write, a `for` header's among them */
  public analyze(program: IProgramSyntax): IBaseAnalysisError[] {
    return program.members.flatMap((member) =>
      StatementNodes.assignments(member.declaration).flatMap(({ target }) =>
        this.check(target),
      ),
    );
  }

  private check(target: TExpression): IBaseAnalysisError[] {
    const constant =
      NamedConstant.of(target, this.context) ?? this.bareEnumMember(target);
    if (constant === null) return [];
    const name =
      target.kind === "postfix"
        ? ExpressionShape.writtenThrough(
            target,
            target.ops.length - constant.opsAfter,
          )
        : target.written;
    return [
      {
        code: "E0981",
        span: target.span,
        message: `'${name}' names ${NAMED[constant.kind].as}, not a variable`,
        helpText: NAMED[constant.kind].help,
        declaredAt: constant.declaredAt,
      },
    ];
  }

  /**
   * `RED <- ...`: a target gives a bare member no enum to belong to (E0424).
   * A header's macro of the name is what C reads there instead.
   */
  private bareEnumMember(target: TExpression): INamedConstant | null {
    const { program, sourceFile } = this.context;
    const head = target.kind === "postfix" ? target.primary : target;
    return head.kind === "identifier" &&
      BareEnumMemberAnalyzer.namesBareMember(head, this.context) &&
      program.headerMacro(sourceFile, head.name) === null
      ? {
          kind: "enum member",
          opsAfter: target.kind === "postfix" ? target.ops.length : 0,
          declaredAt: undefined,
        }
      : null;
  }
}

export default AssignmentTargetAnalyzer;
