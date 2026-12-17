/**
 * ADR-058 explicit length properties: E0867.
 *
 * #1322. Seventeen throws in `PostfixExpressionGenerator`, all reaching the
 * user as `1:0`, and ONE fixture in the whole corpus -- which was about the
 * removed `.length`, not about any of these. Seventeen rejections enforced by
 * code nothing exercised.
 *
 * ## Four of them were not diagnostics at all
 *
 * `Cannot determine .X for '<name>' - type not found in registry` appears four
 * times, once per property. The audit read them as user-facing; they are not.
 * An undeclared name is rejected by E0427 in this same pass, before codegen
 * runs -- probed: `undeclaredName.type_bit_length` reports E0427 at a real position.
 * What is left is a name that IS declared and whose type codegen cannot find,
 * which is the transpiler being wrong rather than the program. They are
 * `invariant()` calls now, not relocations.
 *
 * ## What the rule is
 *
 * A length property names its kind and unit (#1975 review 2), and asks it of
 * the subject it is applied to. `LengthProperty.rule` decides whether the
 * subject can answer -- `.value_*` needs a value, `_element_count` an array or
 * struct, `.memory_char_count` a string -- and a logical bit or byte length
 * still needs a type whose width is known, which this pass checks.
 * The question is asked of the chain WITHOUT the property step -- for
 * `frame.data[0].type_element_count` the subject is `frame.data[0]` -- which is the
 * one operand typer's chain step before the property (#1668), not a second
 * walk of this analyzer's own.
 *
 * ## Structs (#1535)
 *
 * A struct answers `.type_element_count` with its field count, and `.type_bit_length` /
 * `.type_byte_length` with its fields' sizes together, without C padding -- the
 * owner's ruling, ADR-058 resolved question 7. `LengthProperty` decides the
 * number, for this pass, render and 1.4's constants alike.
 *
 * ## Written chains (#2079)
 *
 * The subject rules ask about a value read. The chains a value is WRITTEN TO
 * were collected away from them (#1991) and left with no rule at all: `p.type_byte_length
 * <- 3;` exited 0 and emitted the source spelling, which gcc rejects. A length
 * property is a compile-time fact of a type, not storage (ADR-058's Decision),
 * so a written chain passing THROUGH one is E0977 -- wherever the chain ends,
 * since a subscript past a length still writes it (`p.type_bit_length[0]
 * <- true;` was the same failure mode one op further along) -- and a chain
 * passing through a removed or deprecated name keeps that name's own
 * rejection. Which step the chain passes is the typer's decision, the same
 * one the read position asks (#1760): a scope member named `type_bit_length`
 * is a member, and no property rule applies. A compound update through one
 * (`+<-`) is this rule's too, so CompoundAssignmentAnalyzer defers on it:
 * E0857's advice ("split the read from the write") cannot make a read-only
 * fact writable.
 */

import TYPE_WIDTH from "../../types/TYPE_WIDTH";
import DeclarationParts from "../../utils/DeclarationParts";
import ExpressionNodes from "../../utils/ExpressionNodes";
import ExpressionShape from "../../utils/ExpressionShape";
import StatementNodes from "../../utils/StatementNodes";
import OperandTyper from "../../utils/OperandTyper";
import LengthProperty from "../../utils/LengthProperty";
import ForeignTypeFacts from "../../utils/ForeignTypeFacts";
import LengthSubject from "../../utils/LengthSubject";
import PropertyWrite from "../../utils/PropertyWrite";
import type IChainStep from "../../types/IChainStep";
import type IPropertyWrite from "../../types/IPropertyWrite";
import ILengthPropertyError from "./types/ILengthPropertyError";
import type IAnalysisContext from "./types/IAnalysisContext";
import type TExpression from "../../types/syntax/TExpression";
import type TPostfixOpSyntax from "../../types/syntax/TPostfixOpSyntax";
import type TMemberDeclaration from "../../types/syntax/TMemberDeclaration";
import type IProgramSyntax from "../../types/syntax/IProgramSyntax";
import type IOperandType from "../../types/IOperandType";
import type ISourceSite from "../../types/ISourceSite";
import BindingSite from "../../utils/BindingSite";

/** The CLI argument vector, which answers only `.type_element_count`. */
const ARGS_PARAMETER = "args";

class LengthPropertyCheck {
  private readonly found: ILengthPropertyError[] = [];

  public constructor(private readonly context: IAnalysisContext) {}

  public errors(): ILengthPropertyError[] {
    return this.found;
  }

  /** #1402: `declaredAt`, the declaration the chain being checked is about */
  private report(
    declaredAt: ISourceSite | undefined,
    error: ILengthPropertyError,
  ): void {
    this.found.push({ ...error, declaredAt });
  }

  /** `inFunction`: only a function body runs, so only there can a length be read at runtime */
  public expression(chain: TExpression, inFunction: boolean): void {
    if (chain.kind !== "postfix") return;
    const ops = chain.ops;
    const last = ops.at(-1);
    if (last?.kind !== "member") return;
    const name = last.name;
    // Some op of the chain spells a property's name; the rest need no typing.
    // #2079 review: PropertyWrite holds this head for both paths, read and
    // written, so neither re-decides where the chain is a property chain.
    if (!PropertyWrite.spells(chain)) return;
    // #1976: a literal has no fields, so the name reads the property, and a
    // length property measures a declared value -- owner ruling: never a
    // literal. The typer leaves a string literal untyped, so without this the
    // chain had no subject and its C was `"Hello".value_char_count`.
    if (LengthPropertyCheck.rootsAtLiteral(chain)) {
      const declaredAt = BindingSite.ofSubject(chain, this.context);
      if (name === "length") {
        this.reportDeprecatedLength(last, declaredAt);
      } else {
        this.report(declaredAt, {
          code: "E0867",
          span: last.span,
          message: `.${name} is not available on a literal`,
          helpText:
            "A length property measures a declared value; declare one and ask it (ADR-058).",
        });
      }
      return;
    }
    // #1760 review: whether the name reads the property or a field named
    // like it is the typer's, on the step (ADR-058: a field is a field);
    // #2079 review: what the walk answers to -- the declaration the position
    // is about and a removed or deprecated name's own rejection -- is asked
    // of both paths by one method, not re-derived per path.
    const entry = PropertyWrite.lastOf(chain, this.context);
    if (entry === null) return;
    const declaredAt = this.declaredAtFor(chain, entry);
    if (declaredAt === "handled") return;

    if (LengthPropertyCheck.subjectIsArgs(chain)) {
      if (LengthProperty.parse(entry.property)?.unit !== "element_count") {
        this.report(declaredAt, {
          code: "E0867",
          span: entry.op.span,
          message: `.${entry.property} is not available on 'args'`,
          helpText: "Use .type_element_count for the argument count.",
        });
      }
      return;
    }

    // The subject is the chain WITHOUT the property step: the typer's last
    // step is the property, and what it applies to is that step's `before`.
    // A scope variable may be called `length` (#212): `this.length` binds
    // the member at the chain's root, so there is no property step and no
    // subject, and no property rule applies.
    if (entry.step.before === null) return; // unresolved -- another diagnostic's to report

    // #2514: `samples` is declared in a header the files that include it
    // read differently
    const table = this.context.symbolTable;
    const subject =
      chain.primary.kind === "identifier" ? chain.primary.name : null;
    const readDifferently = subject !== null && table.inDisputedHeader(subject);
    // A bit-field is named as written, up to the property (#2583)
    const fieldName = ExpressionShape.writtenThrough(chain, ops.length - 1);
    this.check(entry.op, entry.property, entry.step, inFunction, declaredAt, {
      readDifferently,
      fieldName,
    });
  }

  private check(
    at: TPostfixOpSyntax,
    property: string,
    step: IChainStep,
    inFunction: boolean,
    declaredAt: ISourceSite | undefined,
    facts: { readDifferently: boolean; fieldName?: string },
  ): void {
    const typed = step.before!;
    const subject = LengthSubject.spelling(typed);
    // `string<N>` and the unsized `const string`, whose capacity is inferred.
    const isString = OperandTyper.isString(typed);

    // ADR-045's storage properties describe a string's buffer: `.capacity` is
    // the declared `N`, `.size` that plus the null terminator. Nothing else
    // has a buffer.
    if (property === "capacity" || property === "size") {
      if (!isString) {
        this.report(declaredAt, {
          code: "E0887",
          span: at.span,
          message: `.${property} is only available on strings, not on '${subject}'`,
          helpText:
            "Use .type_element_count for an array's length, or .type_byte_length for a value's size in bytes (ADR-045).",
        });
      }
      return;
    }

    const name = LengthProperty.parse(property);
    if (name === null) return;
    const lookup = (cName: string) => this.context.program.symbolByCName(cName);
    const rule = LengthProperty.rule(
      name,
      LengthSubject.of(
        step,
        LengthSubject.structTest(
          lookup,
          OperandTyper.headerReader(this.context),
        ),
        facts.fieldName,
      )!,
    );
    if (rule.kind === "error") {
      this.report(declaredAt, {
        code: "E0867",
        span: at.span,
        message: rule.message,
        helpText: rule.helpText,
      });
      return;
    }
    // #2474: a header array declared `[]` that no declaration sizes, or one
    // in a header its including files read differently (#2514), has no count
    // cnx knows; render had nothing to write (`n = ;`, `()`)
    if (name.unit !== "char_count" && typed.dimensions[0] === "") {
      this.report(declaredAt, {
        code: "E0867",
        span: at.span,
        ...(facts.readDifferently
          ? LengthPropertyCheck.readDifferently(property, subject)
          : {
              message: `.${property} is not known for '${subject}', which is declared without a size`,
              helpText:
                "Declare the array with its size, so its length is the one the compiler reads (ADR-058).",
            }),
      });
      return;
    }
    // C initializes a file-scope object with a constant, and a value's
    // length now is not one: the C was `uint32_t n = strlen(s);`, which gcc
    // rejects
    if (!inFunction && LengthProperty.readsAtRuntime(rule)) {
      this.report(declaredAt, {
        code: "E0867",
        span: at.span,
        message: `.${property} is read at runtime, and a file-scope initializer must be constant`,
        helpText:
          "Read it inside a function, or use the .type_ length, which is constant (ADR-058).",
      });
      return;
    }
    // A logical bit or byte length needs a width: a string, a struct whose
    // fields all have one, and an array of either have one
    if (rule.kind === "logical" && name.unit !== "element_count" && !isString) {
      this.checkWidth(
        at,
        property,
        typed,
        LengthProperty.struct(typed.typeName ?? "", lookup),
        lookup,
        declaredAt,
      );
    }
  }

  /**
   * #2514: the E0867 for a length cnx cannot tell because the .cnx files
   * that include the subject's header read it differently, an array's bound
   * or a struct's members (Devin, #2746)
   */
  private static readDifferently(
    property: string,
    subject: string,
  ): { message: string; helpText: string } {
    return {
      message: `.${property} is not known for '${subject}': the .cnx files that include its header read it differently, so cnx cannot tell which size the compiler reads (#2514)`,
      helpText:
        "Include the same configuration before the header in every .cnx file that includes it, so each reads the size the compiler reads (ADR-058).",
    };
  }

  /** The E0867 for a struct whose members do not sum to its length */
  private static undeterminedStructLength(
    property: string,
    subject: string,
  ): { message: string; helpText: string } {
    return {
      message: `Cannot determine .${property} for type '${subject}'`,
      helpText:
        "A struct's length is its fields' sizes together; a pointer field, a field of a type cnx does not read, a union's shared fields, a bit-field, an unnamed member or one a macro writes, and a C++ base or vtable have no size cnx fixes.",
    };
  }

  private checkWidth(
    at: TPostfixOpSyntax,
    property: string,
    typed: IOperandType,
    struct: ReturnType<typeof LengthProperty.struct>,
    lookup: Parameters<typeof LengthProperty.struct>[1],
    declaredAt: ISourceSite | undefined,
  ): void {
    const subject = LengthSubject.spelling(typed);
    const element = typed.typeName ?? "";
    // #1975 (owner ruling): a cnx struct and a header's are each their
    // fields' sizes together, one rule, a header struct's field too; a
    // pointer field has none -- cnx has no pointers. A header's, as the file
    // that declared the value reads it (#2531)
    const read = OperandTyper.headerReader(this.context);
    const bits =
      struct === undefined
        ? ForeignTypeFacts.headerStructOf(typed, read)?.bits
        : LengthProperty.structBits(struct, lookup, read);
    if (bits !== undefined) {
      if (bits === null) {
        // Devin, #2746: a struct in a header its including files read
        // differently has a length cnx cannot tell, as an array's (#2514)
        const disputed =
          this.context.symbolTable.getStructLayout(element) === "disputed";
        this.report(declaredAt, {
          code: "E0867",
          span: at.span,
          ...(disputed
            ? LengthPropertyCheck.readDifferently(property, subject)
            : LengthPropertyCheck.undeterminedStructLength(property, subject)),
        });
      }
      return;
    }
    // An enum and a bitmap both have a fixed width; only a type nothing sizes
    // -- a struct, or a name this pass cannot see -- has none.
    if (
      TYPE_WIDTH[element] === undefined &&
      typed.enumTypeName === null &&
      typed.bitmapTypeName === null
    ) {
      this.report(declaredAt, {
        code: "E0867",
        span: at.span,
        message: `Cannot determine .${property} for type '${subject}'`,
        helpText:
          typed.typeName === null && typed.cType !== null
            ? "cnx has no pointers, so a header's pointer, or a type cnx does not read, has no size."
            : "A length in bits is only defined for a primitive, a string, or an array of them.",
      });
    }
  }

  /**
   * #2079: the rule for a chain a value is written to. A length property is a
   * compile-time fact of a type, not storage (ADR-058), so a written chain
   * passing THROUGH one is E0977 -- wherever the chain ends, `p.type_bit_length[0]
   * <- true` included; a chain passing through a removed or deprecated name
   * keeps its own rejection. Which step is passed through is the typer's
   * decision, as on the read side (#1760: a field spelled like a property
   * is a field), asked by the one walker PropertyWrite shares with reads;
   * when a removed name and a current length both sit on the chain, the
   * removed name's own rejection wins (ADR-058: it keeps that rejection,
   * not E0977's), so `x.memory_byte_length.byte_length <- 1` names
   * `.byte_length` and its replacement.
   */
  public written(chain: TExpression): void {
    const entry = PropertyWrite.writtenTarget(chain, this.context);
    // #2752: a chain through ADR-045's storage properties (`capacity`, `size`)
    // answers null here and still reaches no diagnostic; that issue owns the
    // rejection.
    if (entry === null) return;
    const declaredAt = this.declaredAtFor(chain, entry);
    if (declaredAt === "handled") return;
    this.report(declaredAt, {
      code: "E0977",
      span: entry.op.span,
      message: `Cannot assign to '.${entry.property}': a length property is read-only`,
      helpText:
        "A length property is a compile-time fact of a type, not storage (ADR-058). Assign to a field or a binding; ask the length of what it is.",
    });
  }

  /**
   * #2079 review: the shared head both paths reach once the walk answers:
   * the declaration the position is about (BindingSite's answer, type-headed
   * chains included) and the removed or deprecated name's own rejection --
   * asked once, not re-derived per path. `"handled"` means the rejection
   * was reported and this path stops.
   */
  private declaredAtFor(
    chain: TExpression,
    entry: IPropertyWrite,
  ): ISourceSite | undefined | "handled" {
    const declaredAt = BindingSite.ofLengthSubject(
      chain,
      entry.step,
      this.context,
    );
    if (this.reportRemovedName(entry.op, entry.property, declaredAt))
      return "handled";
    return declaredAt;
  }

  /**
   * E0886 for a removed length name, or for the deprecated `.length`
   * (#2079: writes reached neither). ADR-058 deprecated `.length` outright:
   * it named a different thing on a string, an array and a scalar, and the
   * four shape properties exist to say which was meant -- rejected wherever
   * it appears, so there is no subject to judge, on either path.
   */
  private reportRemovedName(
    at: TPostfixOpSyntax,
    property: string,
    declaredAt: ISourceSite | undefined,
  ): boolean {
    if (property === "length") {
      this.reportDeprecatedLength(at, declaredAt);
      return true;
    }
    const replacement = LengthProperty.removedHelp(property);
    if (replacement === null) return false;
    this.report(declaredAt, {
      code: "E0886",
      span: at.span,
      message: `'.${property}' is removed`,
      helpText: replacement,
    });
    return true;
  }

  private reportDeprecatedLength(
    at: TPostfixOpSyntax,
    declaredAt: ISourceSite | undefined,
  ): void {
    this.report(declaredAt, {
      code: "E0886",
      span: at.span,
      message: `'.length' is deprecated`,
      helpText:
        "Use .value_char_count for a string's length, .type_element_count for an array's, or .type_bit_length / .type_byte_length for a width (ADR-058).",
    });
  }

  /** `"Hello"`, `(true)`, `"Hello"[0]`: a chain whose root is a literal */
  private static rootsAtLiteral(chain: TExpression): boolean {
    return (
      ExpressionShape.unparenthesized(
        chain.kind === "postfix" ? chain.primary : chain,
      ).kind === "literal"
    );
  }

  /** `args` is a parameter, not a declaration this pass records. */
  private static subjectIsArgs(
    chain: Extract<TExpression, { kind: "postfix" }>,
  ): boolean {
    return (
      chain.ops.length === 1 &&
      chain.primary.kind === "identifier" &&
      chain.primary.name === ARGS_PARAMETER
    );
  }

  /**
   * The chains a value is written to. The property rules ask about a value
   * read, and a written chain was never one of their subjects.
   */
  public static targetsIn(
    declaration: TMemberDeclaration,
  ): ReadonlySet<TExpression> {
    if (declaration.kind !== "function") return new Set();
    return new Set(
      StatementNodes.of(declaration.body.statements).flatMap((statement) => {
        if (statement.kind === "assignment") return [statement.target];
        if (statement.kind === "for" && statement.update !== null) {
          return [statement.update.target];
        }
        return [];
      }),
    );
  }
}

class LengthPropertyAnalyzer {
  /** #1456: handed in rather than read off shared state. */
  constructor(private readonly context: IAnalysisContext) {}

  /** Every chain 1.2 returned: read chains get the subject rules, written chains #2079's */
  public analyze(program: IProgramSyntax): ILengthPropertyError[] {
    const check = new LengthPropertyCheck(this.context);
    // only a function body is inside a function -- a scope's members are at
    // file scope
    const visit = (declaration: TMemberDeclaration): void => {
      const targets = LengthPropertyCheck.targetsIn(declaration);
      const inFunction = declaration.kind === "function";
      for (const part of DeclarationParts.of(declaration)) {
        for (const expr of ExpressionNodes.of(part)) {
          if (targets.has(expr)) check.written(expr);
          else check.expression(expr, inFunction);
        }
      }
    };
    for (const member of program.members) visit(member.declaration);
    return check.errors();
  }
}

export default LengthPropertyAnalyzer;
