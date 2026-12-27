/**
 * ADR-017 bare enum members: E0424.
 *
 * #1322. Four throws in `output/` -- two arms in `CodeGenerator`, one in
 * `SwitchGenerator` for a case label, one in `ControlFlowGenerator` for a
 * return -- decided whether an enum member written BARE (`RED` rather than
 * `Color.RED`) stands where something names its enum. Two of them reported
 * `1:0`; the other two computed a position and spent it on the message.
 *
 * ## The rule is about POSITION, read off 2.1's one walk of positions
 *
 * Codegen carried an `expectedType` set by whichever generator was running,
 * cleared by a comparison and suppressed inside a call's arguments. That
 * position is now recorded once, by `ValuePositions` (#1991): each value's
 * innermost site and the site enclosing it. 2.2 plans the type each value is
 * written against from the same sites, and this check reads the enum from them:
 *
 *   names its enum   a variable initializer, a plain or compound assignment,
 *                    a return, a struct-initializer field (even one passed as
 *                    an argument, or declared in a `for` header)
 *   names none       a comparison operand, a subscript, a call argument, an
 *                    assignment's target (E0981's), a slice or bit range
 *                    written to, and a `for` header's own declaration and
 *                    assignments
 *
 * The `for` header's own value is the one row that differs from a statement
 * outside it: #1537 waits on ADR-017 saying whether it names an enum. A field
 * inside it does, as it did before #1991.
 *
 * ## One hole closed, probed
 *
 * `Color c <- YELLOW` with `YELLOW` declared only by `Status` resolved nothing
 * (the expected enum has no such member) and codegen then emitted the bare
 * name into C, exit 0. Here it is E0424 with the enums that do declare it.
 *
 * ## What "bare" means
 *
 * A name is a bare enum member only when nothing else declares it: a local,
 * parameter, const, function or register of the same spelling wins, exactly
 * as codegen resolved a declared name before ever asking the enums. That
 * predicate is E0427's, shared rather than restated.
 */

import type ISourceSite from "../../types/ISourceSite";
import BindingSite from "../../utils/BindingSite";
import type IProgramSyntax from "../../types/syntax/IProgramSyntax";
import SourceOrder from "../../utils/SourceOrder";
import type TExpression from "../../types/syntax/TExpression";
import ProgramAccesses from "../../utils/ProgramAccesses";
import StatementNodes from "../../utils/StatementNodes";
import OperandTyper from "../../utils/OperandTyper";
import EnumMemberSuggestion from "./helpers/EnumMemberSuggestion";
import NamedConstant from "./helpers/NamedConstant";
import ValuePositions from "./helpers/ValuePositions";
import IBareEnumMemberError from "./types/IBareEnumMemberError";
import UndeclaredValueAnalyzer from "./UndeclaredValueAnalyzer";
import type IAnalysisContext from "./types/IAnalysisContext";
import type IValuePositions from "../../types/IValuePositions";
import type IValueSite from "../../types/IValueSite";

const QUALIFY_HELP =
  "A bare enum member is accepted only where its enum is already named -- a declaration or assignment of that type, a return from a function of that type, a field of that type. Elsewhere, qualify it (ADR-017).";

/** The enum a position names, or null when it names none */
type TExpected = string | null;

type TIdentifier = Extract<TExpression, { kind: "identifier" }>;

/** The enum each value's site names (#1991), from 2.1's one walk of sites */
class ExpectedEnums {
  private constructor(
    private readonly context: IAnalysisContext,
    private readonly valuePositions: IValuePositions,
    private readonly forClauses: ReadonlySet<object>,
  ) {}

  static of(
    program: IProgramSyntax,
    context: IAnalysisContext,
    valuePositions: IValuePositions,
  ): ExpectedEnums {
    const forClauses = new Set<object>();
    for (const member of program.members) {
      for (const statement of StatementNodes.in(member.declaration)) {
        if (statement.kind !== "for") continue;
        if (statement.init) forClauses.add(statement.init);
        if (statement.update) forClauses.add(statement.update);
      }
    }
    return new ExpectedEnums(context, valuePositions, forClauses);
  }

  at(expr: TExpression): TExpected {
    const at = this.valuePositions.sites.get(expr);
    return at === undefined ? null : this.ofSite(at, expr);
  }

  /** The enum the site's destination names, as 2.1's walk settled it (#2722) */
  private ofSite(at: IValueSite, expr: TExpression): TExpected {
    const site = at.site;
    switch (site.kind) {
      case "declaration":
        return this.forClauses.has(site.declaration)
          ? null
          : (at.destination?.enumTypeName ?? null);
      case "assignment":
        // A slice or bit range writes elements or bits, and names no enum
        return this.forClauses.has(site.assignment) || site.window !== null
          ? null
          : (at.destination?.enumTypeName ?? null);
      case "return":
        return at.destination?.enumTypeName ?? null;
      case "field":
        return this.fieldEnum(expr);
      default:
        return null;
    }
  }

  private fieldEnum(value: TExpression): TExpected {
    const field = ValuePositions.at(
      this.valuePositions.positions,
      value,
    ).typeText;
    return field !== null && this.context.symbols.knownEnums.has(field)
      ? field
      : null;
  }
}

class BareEnumMemberAnalyzer {
  constructor(private readonly context: IAnalysisContext) {}

  /** #1991: reads 1.2's syntax, not the parse tree */
  public analyze(
    program: IProgramSyntax,
    valuePositions: IValuePositions,
  ): IBareEnumMemberError[] {
    const expected = ExpectedEnums.of(program, this.context, valuePositions);
    const reads = ProgramAccesses.reads(program, valuePositions);
    // A chain's head names a value; it is not one.
    const heads = new Set<TExpression>();
    for (const expr of reads) {
      if (expr.kind === "postfix") heads.add(expr.primary);
    }
    const found: IBareEnumMemberError[] = [];
    for (const expr of reads) {
      if (expr.kind !== "identifier" || heads.has(expr)) continue;
      const error =
        this.check(expr, expected.at(expr)) ??
        this.headerConstant(expr, valuePositions.sites.get(expr));
      if (error !== null) found.push(error);
    }
    return found.sort(SourceOrder.bySpan);
  }

  /** #1402: where the enum declaring the bare member is declared */
  private enumDeclaration(enumName: string): ISourceSite | undefined {
    return BindingSite.ofCName(enumName, this.context);
  }

  /**
   * Whether a bare name, an expression's or a case label's, is an enum's
   * member: some enum declares the name, and nothing else does -- a local,
   * parameter, const, function or register of the spelling wins (E0427's
   * predicate). Whether the place it stands in names its enum is `check`'s.
   */
  static namesBareMember(
    written: Pick<TIdentifier, "name" | "span">,
    context: IAnalysisContext,
  ): boolean {
    const { name, span } = written;
    if (
      EnumMemberSuggestion.enumsDeclaring(name, context.symbols).length === 0
    ) {
      return false;
    }
    const scopePath = OperandTyper.scopePathAt(span, context);
    return !UndeclaredValueAnalyzer.isDeclaredValue(
      name,
      span,
      scopePath,
      context,
    );
  }

  /**
   * A header's enum constant for a cnx enum's parameter, where that enum has
   * a member of its name: an argument names no enum, so the name is the
   * header's there, which g++ refuses for the parameter and gcc passes on.
   */
  private headerConstant(
    identifier: TIdentifier,
    at: IValueSite | undefined,
  ): IBareEnumMemberError | null {
    if (at?.site.kind !== "argument") return null;
    const { name, span } = identifier;
    const parameterEnum = at.destination?.enumTypeName ?? null;
    if (
      parameterEnum === null ||
      !this.context.symbols.enumMembers.get(parameterEnum)?.has(name)
    ) {
      return null;
    }
    const binding = this.context.program.bindValue(
      this.context.sourceFile,
      null,
      name,
      span,
    );
    return NamedConstant.isHeaderEnumMember(binding, this.context)
      ? {
          code: "E0424",
          span,
          declaredAt: this.enumDeclaration(parameterEnum),
          message: `'${name}' is a header's enum constant here, no member of ${parameterEnum}; did you mean '${parameterEnum}.${name}'?`,
          helpText: QUALIFY_HELP,
        }
      : null;
  }

  private check(
    identifier: TIdentifier,
    expected: TExpected,
  ): IBareEnumMemberError | null {
    const symbols = this.context.symbols;
    const name = identifier.name;
    if (!BareEnumMemberAnalyzer.namesBareMember(identifier, this.context)) {
      return null;
    }
    const declaring = EnumMemberSuggestion.enumsDeclaring(name, symbols);
    if (expected !== null && symbols.enumMembers.get(expected)?.has(name)) {
      return null;
    }
    return {
      code: "E0424",
      span: identifier.span,
      declaredAt: this.enumDeclaration(declaring[0]),
      message: EnumMemberSuggestion.message(name, declaring),
      helpText: QUALIFY_HELP,
    };
  }
}

export default BareEnumMemberAnalyzer;
